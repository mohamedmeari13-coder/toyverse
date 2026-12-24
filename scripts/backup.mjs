// npm run backup [-- --every 24h]
// A full copy of the shop's database (pg_dump, custom format) and, with local storage, of the
// uploaded pictures and 3D files. Written to BACKUP_DIR (default backups/), encrypted when
// BACKUP_PASSPHRASE is set, keeping the newest BACKUP_KEEP (default 14) of each kind.
//   DATABASE_URL        the database to copy (from the environment or .env.local)
//   BACKUP_NAME         file name prefix (default: the database name)
//   BACKUP_UPLOADS_DIR  the uploads folder to archive (default .data/uploads when it exists)
//   PG_DUMP             path to pg_dump, when it is not on the PATH (version 17 or newer)
// With --every 24h it keeps running and makes one backup per interval (the Docker backup service).
// Restore with npm run restore -- <file>.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, createWriteStream } from "node:fs";
import { join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { encryptTo } from "./backup-crypto.mjs";

const root = process.env.TOYVERSE_ROOT ?? resolve(import.meta.dirname, "..");
try {
  process.loadEnvFile(join(root, ".env.local"));
} catch {
  /* the environment is set directly */
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("[backup] DATABASE_URL is not set.");
  process.exit(1);
}
const dir = resolve(root, process.env.BACKUP_DIR ?? "backups");
const keep = Math.max(1, Number(process.env.BACKUP_KEEP ?? 14));
const passphrase = process.env.BACKUP_PASSPHRASE ?? "";
const name = (process.env.BACKUP_NAME || new URL(url).pathname.slice(1) || "toyverse").replace(/[^a-zA-Z0-9_-]/g, "-");
const pgDump = process.env.PG_DUMP ?? "pg_dump";
const uploads = process.env.BACKUP_UPLOADS_DIR ?? join(root, ".data/uploads");

function stamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}-${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
}

/** Runs a program and streams its output into a file, encrypting on the way when a passphrase is set. */
async function capture(cmd, args, file) {
  const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
  let err = "";
  child.stderr.on("data", (c) => (err += c));
  const exited = new Promise((res, rej) => {
    child.on("error", rej);
    child.on("exit", (code) => (code === 0 ? res() : rej(new Error(`${cmd} stopped with code ${code}: ${err.trim().slice(0, 500)}`))));
  });
  const tmp = `${file}.partial`;
  try {
    if (passphrase) await encryptTo(child.stdout, tmp, passphrase);
    else await pipeline(child.stdout, createWriteStream(tmp, { mode: 0o600 }));
    await exited;
    renameSync(tmp, file);
  } catch (e) {
    rmSync(tmp, { force: true });
    throw e;
  }
}

function prune(suffix) {
  const files = readdirSync(dir)
    .filter((f) => f.startsWith(`${name}-`) && f.endsWith(suffix))
    .sort()
    .reverse();
  for (const f of files.slice(keep)) rmSync(join(dir, f));
}

async function once() {
  mkdirSync(dir, { recursive: true });
  const at = stamp();
  const enc = passphrase ? ".enc" : "";
  const dbFile = join(dir, `${name}-${at}.dump${enc}`);
  // --no-owner/--no-acl: the copy restores into any database, whoever owns it there.
  await capture(pgDump, ["--format=custom", "--compress=6", "--no-owner", "--no-acl", "--dbname", url], dbFile);
  console.log(`[backup] database → ${dbFile} (${Math.round(statSync(dbFile).size / 1024)} KB${passphrase ? ", encrypted" : ""})`);
  prune(`.dump${enc}`);
  if (existsSync(uploads) && readdirSync(uploads).length > 0) {
    const upFile = join(dir, `${name}-${at}.uploads.tar.gz${enc}`);
    await capture("tar", ["-czf", "-", "-C", uploads, "."], upFile);
    console.log(`[backup] uploads  → ${upFile} (${Math.round(statSync(upFile).size / 1024)} KB)`);
    prune(`.uploads.tar.gz${enc}`);
  }
}

if (!passphrase) console.warn("[backup] BACKUP_PASSPHRASE is not set: the backup is not encrypted. Keep it somewhere private.");
if (spawnSync(pgDump, ["--version"], { encoding: "utf8" }).status !== 0) {
  console.error(`[backup] ${pgDump} was not found. Install the PostgreSQL 17 client tools, set PG_DUMP to its path, or use the Docker backup service.`);
  process.exit(1);
}

const everyIdx = process.argv.indexOf("--every");
if (everyIdx < 0) {
  await once().catch((e) => {
    console.error(`[backup] failed: ${e.message}`);
    process.exit(1);
  });
} else {
  const m = /^(\d+)(m|h)$/.exec(process.argv[everyIdx + 1] ?? "");
  if (!m) {
    console.error("[backup] --every needs a period such as 24h or 90m");
    process.exit(1);
  }
  const ms = Number(m[1]) * (m[2] === "h" ? 3_600_000 : 60_000);
  for (;;) {
    await once().catch((e) => console.error(`[backup] failed: ${e.message}`));
    await new Promise((r) => setTimeout(r, ms));
  }
}
