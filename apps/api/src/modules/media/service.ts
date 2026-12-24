import type { LocalizedText } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { randomToken } from "../../lib/crypto";
import { badRequest } from "../../lib/errors";
import { inspectGlb } from "../../lib/glb";
import { processImage, sniff } from "../../lib/images";

/**
 * Stores an uploaded file. Files are recognised by their contents, never by their name; pictures are
 * decoded and re-encoded (metadata such as location removed) with responsive AVIF and WebP sizes.
 * 3D models are inspected before they are stored (see inspectGlb) and their numbers kept with them.
 */
export async function saveMedia(
  svc: Services,
  data: Buffer,
  opts: { alt?: LocalizedText; actorId?: string | null; originalName?: string; folder?: string; allow?: ("image" | "video" | "model" | "pdf")[] },
) {
  const allow = opts.allow ?? ["image", "video", "model", "pdf"];
  const isPdf = data.subarray(0, 5).toString("latin1") === "%PDF-";
  const kind = isPdf ? { kind: "pdf" as const, mime: "application/pdf" } : sniff(data);
  if (!kind || !allow.includes(kind.kind)) throw badRequest("file_type", "This kind of file is not accepted here");
  const folder = opts.folder ?? `library/${new Date().toISOString().slice(0, 7)}`;
  const base = `${folder}/${randomToken(10).replace(/[^a-zA-Z0-9]/g, "x")}`;
  if (kind.kind === "image") {
    if (data.length > 15 * 1024 * 1024) throw badRequest("too_large", "Images can be up to 15 MB");
    const img = await processImage(data);
    await svc.storage.put(`${base}.webp`, img.original, "image/webp");
    const variants: { format: string; width: number; key: string }[] = [];
    for (const v of img.variants) {
      const key = `${base}-${v.width}.${v.format}`;
      await svc.storage.put(key, v.data, `image/${v.format}`);
      variants.push({ format: v.format, width: v.width, key });
    }
    return svc.db.media.create({
      data: { kind: "IMAGE", storageKey: `${base}.webp`, mime: "image/webp", sizeBytes: img.original.length, width: img.width, height: img.height, variants: variants as never, blurDataUrl: img.blurDataUrl, alt: (opts.alt ?? undefined) as never, originalName: opts.originalName?.slice(0, 200), createdById: opts.actorId ?? null },
    });
  }
  if (data.length > 40 * 1024 * 1024) throw badRequest("too_large", "Files can be up to 40 MB");
  const meta = kind.kind === "model" ? inspectGlb(data) : null;
  const ext = kind.kind === "pdf" ? "pdf" : kind.kind === "model" ? "glb" : kind.mime === "video/webm" ? "webm" : "mp4";
  await svc.storage.put(`${base}.${ext}`, data, kind.mime);
  return svc.db.media.create({
    data: { kind: kind.kind === "pdf" ? "DOCUMENT" : kind.kind === "model" ? "MODEL" : "VIDEO", storageKey: `${base}.${ext}`, mime: kind.mime, sizeBytes: data.length, meta: (meta ?? undefined) as never, alt: (opts.alt ?? undefined) as never, originalName: opts.originalName?.slice(0, 200), createdById: opts.actorId ?? null },
  });
}
