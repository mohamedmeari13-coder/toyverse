"use client";

import { useRef, useState } from "react";
import { adminApi } from "./api";
import { useAdmin } from "./context";
import { Dialog, Empty, errorText, Loading, useData } from "./ui";

export interface MediaItem {
  id: string;
  kind: "IMAGE" | "VIDEO" | "MODEL";
  url: string;
  image: { url: string; alt: string; sources: { format: string; width: number; url: string }[] } | null;
  meta: Record<string, unknown> | null;
  originalName: string | null;
  sizeBytes: number;
  createdAt: string;
}

/** The smallest picture good enough for a thumbnail. */
export const thumbOf = (m: Pick<MediaItem, "url" | "image">, min = 240) => {
  const s = [...(m.image?.sources ?? [])].sort((a, b) => a.width - b.width).find((x) => x.width >= min);
  return s?.url ?? m.image?.url ?? m.url;
};

export const sizeText = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** Upload one file to the media library; resolves with the stored item. */
export async function uploadMedia(file: File, alt?: string) {
  const form = new FormData();
  form.append("file", file);
  if (alt) form.append("alt", alt);
  return adminApi<{ id: string; kind: MediaItem["kind"]; url: string; width: number | null; height: number | null; meta: Record<string, unknown> | null }>("/admin/media", { method: "POST", form });
}

/**
 * Choose pictures (or a 3D model) from the media library, or upload new ones. Uploads are
 * checked by the API before they are kept (GLB structure, size, triangle count).
 */
export function MediaPicker({ open, onClose, onPick, kind = "IMAGE", multiple }: { open: boolean; onClose: () => void; onPick: (items: MediaItem[]) => void; kind?: "IMAGE" | "MODEL"; multiple?: boolean }) {
  const { t, notify } = useAdmin();
  const [page, setPage] = useState(1);
  const q = useData<MediaItem[]>(open ? `/admin/media?kind=${kind}&page=${page}` : null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [uploading, setUploading] = useState(0);
  const file = useRef<HTMLInputElement>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const list = [...files].slice(0, multiple ? 20 : 1);
    setUploading(list.length);
    const added: string[] = [];
    for (const f of list) {
      try {
        const m = await uploadMedia(f);
        added.push(m.id);
      } catch (err) {
        notify(`${f.name}: ${errorText(t, err)}`, "error");
      }
      setUploading((n) => n - 1);
    }
    if (file.current) file.current.value = "";
    setPage(1);
    await q.reload();
    if (added.length) setChosen((c) => (multiple ? [...c, ...added] : added.slice(-1)));
  }

  const items = q.data ?? [];
  return (
    <Dialog open={open} onClose={onClose} title={kind === "MODEL" ? t("pick3dFile") : t("pickPictures")} wide>
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border-2 border-dashed border-line p-4" onDragOver={(e) => e.preventDefault()} onDrop={(e) => (e.preventDefault(), void onFiles(e.dataTransfer.files))}>
        <input ref={file} type="file" className="sr-only" id="media-upload" accept={kind === "MODEL" ? ".glb,model/gltf-binary" : "image/jpeg,image/png,image/webp,image/avif"} multiple={multiple} onChange={(e) => void onFiles(e.target.files)} />
        <label htmlFor="media-upload" className="btn btn-ghost btn-sm cursor-pointer">
          {t("uploadNew")}
        </label>
        <p className="text-sm text-muted">{kind === "MODEL" ? t("uploadGlbHint") : t("uploadImageHint")}</p>
        {uploading > 0 && (
          <p className="text-sm font-semibold" role="status">
            {t("uploadingN", { n: uploading })}
          </p>
        )}
      </div>
      {q.loading && !q.data ? (
        <Loading />
      ) : items.length === 0 ? (
        <Empty>{kind === "MODEL" ? t("no3dFiles") : t("noPictures")}</Empty>
      ) : (
        <ul className="grid max-h-[50svh] grid-cols-3 gap-3 overflow-y-auto p-1 sm:grid-cols-4 md:grid-cols-5">
          {items.map((m) => {
            const on = chosen.includes(m.id);
            return (
              <li key={m.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setChosen((c) => (on ? c.filter((x) => x !== m.id) : multiple ? [...c, m.id] : [m.id]))}
                  className={`block w-full overflow-hidden rounded-xl bg-surface-2 text-start ${on ? "ring-4 ring-primary" : "ring-1 ring-line hover:ring-2 hover:ring-primary/60"}`}
                >
                  {m.kind === "IMAGE" ? (
                    <img src={thumbOf(m)} alt={m.image?.alt || m.originalName || ""} className="aspect-square w-full object-cover" loading="lazy" />
                  ) : (
                    <span className="grid aspect-square w-full place-items-center text-3xl" aria-hidden>
                      🧊
                    </span>
                  )}
                  <span className="block truncate px-2 py-1 text-xs text-muted">
                    {m.originalName ?? m.id} · {sizeText(m.sizeBytes)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label={t("prevPage")}>
            <span aria-hidden className="rtl:rotate-180">
              ←
            </span>
          </button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={items.length < 60} onClick={() => setPage((p) => p + 1)} aria-label={t("nextPage")}>
            <span aria-hidden className="rtl:rotate-180">
              →
            </span>
          </button>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            {t("cancel")}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!chosen.length}
            onClick={() => {
              onPick(items.filter((m) => chosen.includes(m.id)));
              setChosen([]);
              onClose();
            }}
          >
            {t("useChosen", { n: chosen.length })}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
