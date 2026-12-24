"use client";

import { useRef, useState } from "react";
import { dateTime } from "@/lib/format";
import { useAdmin } from "../context";
import { sizeText, thumbOf, uploadMedia, type MediaItem } from "../MediaPicker";
import { ModelPreview } from "../ModelPreview";
import { Dialog, Empty, errorText, Loaded, PageHeader, useData } from "../ui";

/** Every uploaded picture and 3D model; upload more, and check any GLB in 3D before using it. */
export function Media() {
  const { t, locale, notify } = useAdmin();
  const [kind, setKind] = useState<"IMAGE" | "MODEL">("IMAGE");
  const [page, setPage] = useState(1);
  const q = useData<MediaItem[]>(`/admin/media?kind=${kind}&page=${page}`);
  const [open, setOpen] = useState<MediaItem | null>(null);
  const [uploading, setUploading] = useState(0);
  const file = useRef<HTMLInputElement>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const list = [...files].slice(0, 20);
    setUploading(list.length);
    let done = 0;
    for (const f of list) {
      try {
        await uploadMedia(f);
        done++;
      } catch (err) {
        notify(`${f.name}: ${errorText(t, err)}`, "error");
      }
      setUploading((n) => n - 1);
    }
    if (file.current) file.current.value = "";
    if (done) notify(t("uploadedN", { n: done }));
    setPage(1);
    void q.reload();
  }

  return (
    <>
      <PageHeader
        title={t("navMedia")}
        subtitle={t("mediaIntro")}
        actions={
          <>
            <input ref={file} id="media-page-upload" type="file" className="sr-only" multiple accept={kind === "MODEL" ? ".glb,model/gltf-binary" : "image/jpeg,image/png,image/webp,image/avif"} onChange={(e) => void onFiles(e.target.files)} />
            <label htmlFor="media-page-upload" className="btn btn-primary btn-sm cursor-pointer">
              {uploading ? t("uploadingN", { n: uploading }) : kind === "MODEL" ? t("uploadGlb") : t("uploadPictures")}
            </label>
          </>
        }
      />
      <div className="mb-4 flex w-fit gap-1 rounded-full bg-surface p-1 shadow-[inset_0_0_0_1.5px_var(--c-line)]" role="group" aria-label={t("filter")}>
        {(["IMAGE", "MODEL"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => (setKind(k), setPage(1))} className={`rounded-full px-4 py-2 text-sm font-semibold ${kind === k ? "bg-primary text-primary-ink" : "text-muted hover:text-ink"}`}>
            {k === "IMAGE" ? t("pictures") : t("models3d")}
          </button>
        ))}
      </div>
      <p className="mb-4 text-sm text-muted">{kind === "MODEL" ? t("uploadGlbHint") : t("uploadImageHint")}</p>
      <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => (e.preventDefault(), void onFiles(e.dataTransfer.files))}>
        <Loaded q={q}>
          {(items) =>
            items.length === 0 ? (
              <Empty>{kind === "MODEL" ? t("no3dFiles") : t("noPictures")}</Empty>
            ) : (
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
                {items.map((m) => (
                  <li key={m.id}>
                    <button type="button" onClick={() => setOpen(m)} className="card block w-full overflow-hidden text-start hover:ring-2 hover:ring-primary">
                      {m.kind === "IMAGE" ? (
                        <img src={thumbOf(m, 320)} alt={m.image?.alt || ""} className="aspect-square w-full bg-surface-2 object-cover" loading="lazy" />
                      ) : (
                        <span className="grid aspect-square w-full place-items-center bg-surface-2 text-4xl" aria-hidden>
                          🧊
                        </span>
                      )}
                      <span className="block truncate px-3 pt-2 text-sm font-semibold">{m.originalName ?? m.id}</span>
                      <span className="block px-3 pb-2 text-xs text-muted">
                        {sizeText(m.sizeBytes)} · {dateTime(m.createdAt, locale)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          }
        </Loaded>
      </div>
      <div className="mt-4 flex justify-center gap-2">
        <button type="button" className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label={t("prevPage")}>
          <span aria-hidden className="rtl:rotate-180">
            ←
          </span>
        </button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={(q.data?.length ?? 0) < 60} onClick={() => setPage((p) => p + 1)} aria-label={t("nextPage")}>
          <span aria-hidden className="rtl:rotate-180">
            →
          </span>
        </button>
      </div>

      <Dialog open={Boolean(open)} onClose={() => setOpen(null)} title={open?.originalName ?? ""} wide>
        {open && (
          <div className="space-y-4">
            {open.kind === "MODEL" ? <ModelPreview url={open.url} height={420} /> : <img src={open.image?.url ?? open.url} alt={open.image?.alt || ""} className="mx-auto max-h-[60svh] rounded-xl" />}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
              <dt className="text-muted">{t("fileSize")}</dt>
              <dd className="num">{sizeText(open.sizeBytes)}</dd>
              {Object.entries(open.meta ?? {})
                .filter(([, v]) => typeof v === "number" || typeof v === "string")
                .slice(0, 6)
                .map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-muted">{k}</dt>
                    <dd className="num">{typeof v === "number" ? v.toLocaleString("en") : String(v)}</dd>
                  </div>
                ))}
            </dl>
            <p className="text-sm">
              <span className="text-muted">{t("fileAddress")}:</span>{" "}
              <code className="num break-all rounded bg-surface-2 px-1.5 py-0.5 text-xs">{open.url}</code>
            </p>
          </div>
        )}
      </Dialog>
    </>
  );
}
