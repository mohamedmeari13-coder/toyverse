import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { loadEnv } from "../config/env";
import { hashPassword, randomToken } from "../lib/crypto";
import { repoRoot } from "../lib/root";
import { createServices } from "../services";

/**
 * Staff sign-ins from the command line, for the first owner of a real store or a forgotten password.
 * The new password is written to a git-ignored file, never printed.
 *
 *   npm run staff -- list
 *   npm run staff -- add  <email> [owner|manager|clerk|viewer] [name...]
 *   npm run staff -- reset <email>       new password, signs out everywhere, clears a lock
 *   npm run staff -- disable <email>
 */
const ROOT = repoRoot(import.meta.url);
try {
  process.loadEnvFile(resolve(ROOT, ".env.local"));
} catch {
  // Optional: a server has its environment set directly.
}
const env = loadEnv(process.env);
const svc = await createServices(env);
const db = svc.db;
const [command, emailIn, roleIn, ...nameParts] = process.argv.slice(2);
const email = emailIn?.trim().toLowerCase();

function savePassword(address: string, password: string) {
  const file = resolve(ROOT, `.data/login-${address.replace(/[^a-z0-9]+/g, "-")}.txt`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `Admin sign-in\naddress: ${env.PUBLIC_WEB_URL}/admin\nemail: ${address}\npassword: ${password}\n\nChange it after signing in, then delete this file.\n`, { mode: 0o600 });
  return file;
}

const newPassword = () => `${randomToken(9)}-${randomToken(6)}`;

try {
  if (command === "list") {
    const rows = await db.user.findMany({ where: { kind: "STAFF" }, include: { employee: { include: { role: true } } }, orderBy: { createdAt: "asc" } });
    for (const u of rows) console.log(`${u.isActive ? "active  " : "disabled"}  ${u.email.padEnd(36)} ${u.employee?.role.key ?? "-"}${u.lockedUntil && u.lockedUntil > new Date() ? "  (locked)" : ""}`);
  } else if (command === "add" && email) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("That is not an email address");
    if (await db.user.findUnique({ where: { email } })) throw new Error("This email already has an account");
    const role = await db.role.findUnique({ where: { key: roleIn ?? "clerk" } });
    if (!role) throw new Error(`No role "${roleIn}". Roles: ${(await db.role.findMany()).map((r) => r.key).join(", ")}`);
    const password = newPassword();
    await db.user.create({ data: { kind: "STAFF", email, name: nameParts.join(" ") || email.split("@")[0]!, passwordHash: await hashPassword(password), employee: { create: { role: { connect: { id: role.id } } } } } });
    console.log(`Added ${email} as ${role.key}. Password saved in ${savePassword(email, password)}`);
  } else if (command === "reset" && email) {
    const user = await db.user.findUnique({ where: { email } });
    if (!user || user.kind !== "STAFF") throw new Error("No staff account with this email");
    const password = newPassword();
    await db.$transaction([
      db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password), failedLogins: 0, lockedUntil: null, isActive: true } }),
      db.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    console.log(`New password for ${email} saved in ${savePassword(email, password)}. Every earlier sign-in was ended.`);
  } else if (command === "disable" && email) {
    const user = await db.user.findUnique({ where: { email } });
    if (!user || user.kind !== "STAFF") throw new Error("No staff account with this email");
    const owners = await db.user.count({ where: { kind: "STAFF", isActive: true, employee: { role: { key: "owner" } } } });
    const isOwner = (await db.employee.findUnique({ where: { userId: user.id }, include: { role: true } }))?.role.key === "owner";
    if (isOwner && owners <= 1) throw new Error("This is the only active owner. Add another owner first.");
    await db.$transaction([
      db.user.update({ where: { id: user.id }, data: { isActive: false } }),
      db.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    console.log(`Disabled ${email} and ended its sign-ins.`);
  } else {
    console.log("Usage: npm run staff -- list | add <email> [role] [name] | reset <email> | disable <email>");
    process.exitCode = 1;
  }
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
} finally {
  await svc.close();
}
