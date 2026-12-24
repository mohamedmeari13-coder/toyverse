// npm run restore -- <backup file> [--yes]
// Puts a backup made by npm run backup back into DATABASE_URL, replacing what is there, or an
// uploads archive (….uploads.tar.gz[.enc]) back into the uploads folder. Encrypted files need
// BACKUP_PASSPHRASE. Without --yes it only says what it would do.
// Practise it on a spare database now and then: a backup is only proven once it restores.
//   PG_RESTORE  path to pg_restore, when it is not on the PATH (version 17 or newer)
import { spawn } from "node:child_process";
import { createReadStream, existsSync, mkdirSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { PassThrough } from "node:stream";
import { decryptTo, isEncrypted } from "./backup-crypto.mjs";

const root = process.env.TOYVERSE_ROOT ?? resolve(import.meta.dirname, "..");
try {
  process.loadEnvFile(join(root, ".env.local"));
} catch {
  /* the environment is set directly */
}

const file = process.argv.slice(2).find((a) => !a.startsWith("--"));
const yes = process.argv.includes("--yes");
if (!file || !existsSync(file)) {
  console.error("Usage: npm run restore -- <backup file> [--yes]");
  process.exit(1);
}
const encrypted = isEncrypted(file);
const passphrase = process.env.BACKUP_PASSPHRASE ?? "";
if (encrypted && !passphrase) {
  console.error("[restore] this backup is encrypted: set BACKUP_PASSPHRASE.");
  process.exit(1);
}
const isUploads = /\.uploads\.tar\.gz(\.enc)?$/.test(file);

/** The backup's plain bytes as a stream (decrypted on the way when needed). */
function plain() {
  if (!encrypted) return { stream: createReadStream(file), done: Promise.resolve() };
  const stream = new PassThrough();
  const done = decryptTo(file, stream, passphrase);
  return { stream, done };
}

function feed(cmd, args) {
  return new Promise((res, rej) => {
    const { stream, done } = plain();
    const child = spawn(cmd, args, { stdio: ["pipe", "inherit", "pipe"] });
    let err = "";
    child.stderr.on("data", (c) => (err += c));
    child.on("error", rej);
    stream.pipe(child.stdin);
    done.catch((e) => {
      child.kill();
      rej(new Error(`the backup could not be decrypted (wrong passphrase, or the file was changed): ${e.message}`));
    });
    child.on("exit", (code) => (code === 0 ? res(err) : rej(new Error(`${cmd} stopped with code ${code}: ${err.trim().slice(-800)}`))));
  });
}

if (isUploads) {
  const target = resolve(process.env.BACKUP_UPLOADS_DIR ?? join(root, ".data/uploads"));
  console.log(`[restore] uploads archive ${basename(file)} → ${target}`);
  if (!yes) {
    console.log("Add --yes to unpack it there (files with the same name are replaced).");
    process.exit(0);
  }
  mkdirSync(target, { recursive: true });
  await feed("tar", ["-xzf", "-", "-C", target]);
  console.log("[restore] uploads restored.");
} else {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("[restore] DATABASE_URL is not set.");
    process.exit(1);
  }
  const u = new URL(url);
  console.log(`[restore] database backup ${basename(file)} → ${u.hostname}:${u.port || 5432}${u.pathname} (everything in it is replaced)`);
  if (!yes) {
    console.log("Stop the API first, then add --yes to restore.");
    process.exit(0);
  }
  await feed(process.env.PG_RESTORE ?? "pg_restore", ["--clean", "--if-exists", "--no-owner", "--no-acl", "--single-transaction", "--exit-on-error", "--dbname", url]);
  console.log("[restore] database restored. Start the API again; it applies any newer migrations on start (npm start) or via the migrate service (Docker).");
}
