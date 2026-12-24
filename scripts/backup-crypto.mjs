// Encryption for backup files: AES-256-GCM with a key made from a passphrase by scrypt.
// File layout: "TVBK1" (5 bytes) | salt (16) | iv (12) | ciphertext … | auth tag (16)
// Streams, so a large database never has to fit in memory.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { createReadStream, createWriteStream, openSync, readSync, closeSync, statSync } from "node:fs";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const MAGIC = Buffer.from("TVBK1");
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const key = (passphrase, salt) => scryptSync(passphrase, salt, 32, SCRYPT);

/** True when the file starts with the backup encryption header. */
export function isEncrypted(file) {
  const fd = openSync(file, "r");
  try {
    const head = Buffer.alloc(MAGIC.length);
    readSync(fd, head, 0, head.length, 0);
    return head.equals(MAGIC);
  } finally {
    closeSync(fd);
  }
}

/** Encrypts a readable stream into a file. */
export async function encryptTo(source, file, passphrase) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(passphrase, salt), iv);
  const out = createWriteStream(file, { mode: 0o600 });
  out.write(Buffer.concat([MAGIC, salt, iv]));
  const tagAtEnd = new Transform({
    transform(chunk, _enc, done) {
      done(null, chunk);
    },
    flush(done) {
      this.push(cipher.getAuthTag());
      done();
    },
  });
  await pipeline(source, cipher, tagAtEnd, out);
}

/** Decrypts a backup file into a writable stream. Throws when the passphrase is wrong or the file was changed. */
export async function decryptTo(file, target, passphrase) {
  const size = statSync(file).size;
  const headLen = MAGIC.length + 16 + 12;
  if (size < headLen + 16) throw new Error("the backup file is too short to be a backup");
  const fd = openSync(file, "r");
  const head = Buffer.alloc(headLen);
  const tag = Buffer.alloc(16);
  readSync(fd, head, 0, headLen, 0);
  readSync(fd, tag, 0, 16, size - 16);
  closeSync(fd);
  if (!head.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("not an encrypted TOYVERSE backup");
  const salt = head.subarray(MAGIC.length, MAGIC.length + 16);
  const iv = head.subarray(MAGIC.length + 16);
  const decipher = createDecipheriv("aes-256-gcm", key(passphrase, salt), iv);
  decipher.setAuthTag(tag);
  await pipeline(createReadStream(file, { start: headLen, end: size - 17 }), decipher, target);
}
