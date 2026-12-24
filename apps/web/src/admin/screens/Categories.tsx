"use client";

import { useState } from "react";
import { pickText, SCENES, type LocalizedText, type SceneKey } from "@toyverse/shared";
import { adminApi } from "../api";
import { useAdmin } from "../context";
import type { AdminKey } from "../i18n";
import { MediaPicker, thumbOf } from "../MediaPicker";
import { posterOf, useToyLibrary } from "../toys";
import { Badge, Card, cleanText, Dialog, Empty, Field, LangText, Loaded, PageHeader, SelectField, TextField, Toggle, useData, useSubmit } from "../ui";
import { ToyPicker } from "./ProductEditor";

interface Category {
  id: string;
  slug: string;
  parentId: string | null;
  name: LocalizedText;
  description: LocalizedText | null;
  scene: SceneKey;
  iconToy: string | null;
  color: string | null;
  imageId: string | null;
  sortOrder: number;
  isVisible: boolean;
  seo: { title?: LocalizedText; description?: LocalizedText } | null;
  _count: { products: number };
}
interface Brand {
  id: string;
  slug: string;
  name: string;
  logoId: string | null;
  _count: { products: number };
}

export const SCENE_KEY: Record<SceneKey, AdminKey> = {
  "race-track": "sceneRaceTrack",
  "learning-sky": "sceneLearningSky",
  "pastel-nursery": "sceneNursery",
  dollhouse: "sceneDollhouse",
  "robot-lab": "sceneRobotLab",
  playground: "scenePlayground",
  construction: "sceneConstruction",
  jungle: "sceneJungle",
};

type CatDraft = Omit<Category, "id" | "_count" | "sortOrder" | "seo"> & { id?: string; sortOrder: number; seo: { title: LocalizedText; description: LocalizedText }; imageUrl: string | null };

export function Categories() {
  const { t, locale, can } = useAdmin();
  const cats = useData<Category[]>("/admin/categories");
  const brands = useData<Brand[]>("/admin/brands");
  const toys = useToyLibrary();
  const [editing, setEditing] = useState<CatDraft | null>(null);
  const [brand, setBrand] = useState<{ id?: string; slug: string; name: string } | null>(null);
  const [picking, setPicking] = useState<"toy" | "image" | null>(null);
  const { busy, errors, run } = useSubmit();
  const edit = can("catalog.edit");

  async function saveCategory() {
    if (!editing) return;
    const body = {
      slug: editing.slug.trim(),
      parentId: editing.parentId || null,
      name: cleanText(editing.name) ?? {},
      description: cleanText(editing.description) ?? undefined,
      scene: editing.scene,
      iconToy: editing.iconToy,
      color: editing.color || null,
      imageId: editing.imageId,
      sortOrder: editing.sortOrder,
      isVisible: editing.isVisible,
      seo: { title: cleanText(editing.seo.title) ?? undefined, description: cleanText(editing.seo.description) ?? undefined },
    };
    const ok = await run(() => (editing.id ? adminApi(`/admin/categories/${editing.id}`, { method: "PUT", body }) : adminApi("/admin/categories", { method: "POST", body })));
    if (ok !== undefined) {
      setEditing(null);
      void cats.reload();
    }
  }

  async function remove(c: Category) {
    if (!confirm(`${t("delete")}: ${pickText(c.name, locale)}?`)) return;
    const ok = await run(() => adminApi(`/admin/categories/${c.id}`, { method: "DELETE" }), "deleted");
    if (ok !== undefined) void cats.reload();
  }

  async function reorder(list: Category[], i: number, by: number) {
    const ids = list.map((c) => c.id);
    const [x] = ids.splice(i, 1);
    ids.splice(i + by, 0, x!);
    const ok = await run(() => adminApi("/admin/categories/order", { method: "POST", body: { ids } }), null);
    if (ok !== undefined) void cats.reload();
  }

  async function saveBrand() {
    if (!brand) return;
    const body = { slug: brand.slug.trim(), name: brand.name.trim(), logoId: null };
    const ok = await run(() => (brand.id ? adminApi(`/admin/brands/${brand.id}`, { method: "PUT", body }) : adminApi("/admin/brands", { method: "POST", body })));
    if (ok !== undefined) {
      setBrand(null);
      void brands.reload();
    }
  }

  const slugFor = async (name: string, kind: "category" | "product") => (await adminApi<{ slug: string }>(`/admin/slug?kind=${kind}&name=${encodeURIComponent(name)}`).catch(() => null))?.slug ?? "";

  return (
    <>
      <PageHeader
        title={t("navCategories")}
        subtitle={t("categoriesIntro")}
        actions={
          edit && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setEditing({ slug: "", parentId: null, name: {}, description: {}, scene: "playground", iconToy: null, color: null, imageId: null, sortOrder: cats.data?.length ?? 0, isVisible: true, seo: { title: {}, description: {} }, imageUrl: null })}
            >
              + {t("newCategory")}
            </button>
          )
        }
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card title={t("categories")}>
          <Loaded q={cats}>
            {(list) =>
              list.length === 0 ? (
                <Empty />
              ) : (
                <ul className="divide-y divide-line">
                  {list.map((c, i) => (
                    <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl" style={{ background: c.color ?? "var(--c-surface2)" }}>
                        {c.iconToy ? <img src={posterOf(c.iconToy, null, toys) ?? ""} alt="" className="size-11 object-contain" /> : <span aria-hidden>🗂️</span>}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">
                          {c.parentId ? "↳ " : ""}
                          {pickText(c.name, locale)}
                        </span>
                        <span className="flex flex-wrap gap-2 text-xs text-muted">
                          <span className="num">/c/{c.slug}</span>· {t(SCENE_KEY[c.scene])} · {t("nProducts", { n: c._count.products })}
                          {!c.isVisible && <Badge tone="warn">{t("hidden")}</Badge>}
                        </span>
                      </span>
                      {edit && (
                        <span className="flex gap-1">
                          <button type="button" className="btn btn-ghost btn-sm !min-h-9 !px-3" disabled={i === 0 || busy} onClick={() => reorder(list, i, -1)} aria-label={`${t("moveUp")}: ${pickText(c.name, locale)}`}>
                            ↑
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm !min-h-9 !px-3" disabled={i === list.length - 1 || busy} onClick={() => reorder(list, i, 1)} aria-label={`${t("moveDown")}: ${pickText(c.name, locale)}`}>
                            ↓
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm !min-h-9" onClick={() => setEditing({ ...c, description: c.description ?? {}, seo: { title: c.seo?.title ?? {}, description: c.seo?.description ?? {} }, imageUrl: null })}>
                            {t("edit")}
                          </button>
                          {c._count.products === 0 && (
                            <button type="button" className="btn btn-ghost btn-sm !min-h-9 text-accent" onClick={() => remove(c)}>
                              {t("delete")}
                            </button>
                          )}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )
            }
          </Loaded>
        </Card>
        <Card
          title={t("brands")}
          actions={
            edit && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBrand({ slug: "", name: "" })}>
                + {t("add")}
              </button>
            )
          }
        >
          <Loaded q={brands}>
            {(list) =>
              list.length === 0 ? (
                <p className="text-sm text-muted">{t("noBrands")}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {list.map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-3 py-2.5">
                      <span>
                        <span className="block font-semibold">{b.name}</span>
                        <span className="text-xs text-muted">{t("nProducts", { n: b._count.products })}</span>
                      </span>
                      {edit && (
                        <button type="button" className="btn btn-ghost btn-sm !min-h-9" onClick={() => setBrand(b)}>
                          {t("edit")}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )
            }
          </Loaded>
        </Card>
      </div>

      <Dialog open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? t("editCategory") : t("newCategory")} wide>
        {editing && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void saveCategory();
            }}
          >
            <LangText label={t("name")} value={editing.name} onChange={(name) => setEditing({ ...editing, name })} required maxLength={80} error={errors.name} />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label={t("address")} value={editing.slug} onChange={(slug) => setEditing({ ...editing, slug: slug.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} dir="ltr" required hint={`/${locale}/c/${editing.slug || "…"}`} error={errors.slug} />
              <div className="flex items-end">
                <button type="button" className="btn btn-ghost btn-sm" onClick={async () => setEditing({ ...editing, slug: await slugFor(editing.name.en || editing.name.he || editing.name.ar || "", "category") })}>
                  {t("slugFromName")}
                </button>
              </div>
              <SelectField label={t("parentCategory")} value={editing.parentId ?? ""} onChange={(v) => setEditing({ ...editing, parentId: v || null })} options={[{ value: "", label: t("none") }, ...(cats.data ?? []).filter((c) => c.id !== editing.id).map((c) => ({ value: c.id, label: pickText(c.name, locale) }))]} error={errors.parentId} />
              <SelectField label={t("scene3d")} value={editing.scene} onChange={(scene) => setEditing({ ...editing, scene })} options={SCENES.map((s) => ({ value: s, label: t(SCENE_KEY[s]) }))} hint={t("scene3dHint")} />
            </div>
            <LangText label={t("description")} value={editing.description} onChange={(description) => setEditing({ ...editing, description })} multiline rows={3} maxLength={2000} />
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={t("iconToy")}>
                {(f) => (
                  <button id={f.id} type="button" className="btn btn-ghost btn-sm justify-start" onClick={() => setPicking("toy")}>
                    {editing.iconToy ? <img src={posterOf(editing.iconToy, null, toys) ?? ""} alt="" className="size-7 object-contain" /> : null}
                    {editing.iconToy ? pickText(toys?.[editing.iconToy]?.name, locale) || editing.iconToy : t("chooseToy")}
                  </button>
                )}
              </Field>
              <Field label={t("cardColour")}>
                {(f) => (
                  <div className="flex items-center gap-2">
                    <input id={f.id} type="color" className="h-12 w-14 cursor-pointer rounded-xl bg-surface p-1 ring-1 ring-line" value={editing.color ?? "#fff0dc"} onChange={(e) => setEditing({ ...editing, color: e.target.value })} />
                    {editing.color && (
                      <button type="button" className="text-sm text-muted underline" onClick={() => setEditing({ ...editing, color: null })}>
                        {t("themeDefault")}
                      </button>
                    )}
                  </div>
                )}
              </Field>
              <Field label={t("coverPicture")}>
                {(f) => (
                  <div className="flex items-center gap-2">
                    {editing.imageUrl && <img src={editing.imageUrl} alt="" className="size-12 rounded-lg object-cover" />}
                    <button id={f.id} type="button" className="btn btn-ghost btn-sm" onClick={() => setPicking("image")}>
                      {editing.imageId ? t("change") : t("choose")}
                    </button>
                    {editing.imageId && (
                      <button type="button" className="text-sm text-muted underline" onClick={() => setEditing({ ...editing, imageId: null, imageUrl: null })}>
                        {t("remove")}
                      </button>
                    )}
                  </div>
                )}
              </Field>
            </div>
            <Toggle label={t("showInShop")} checked={editing.isVisible} onChange={(isVisible) => setEditing({ ...editing, isVisible })} />
            <details>
              <summary className="cursor-pointer font-semibold">{t("seoTitle")}</summary>
              <div className="mt-3 space-y-3">
                <LangText label={t("seoPageTitle")} value={editing.seo.title} onChange={(title) => setEditing({ ...editing, seo: { ...editing.seo, title } })} maxLength={70} />
                <LangText label={t("seoDescription")} value={editing.seo.description} onChange={(description) => setEditing({ ...editing, seo: { ...editing.seo, description } })} multiline rows={2} maxLength={170} />
              </div>
            </details>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>
                {t("cancel")}
              </button>
              <button className="btn btn-primary btn-sm" disabled={busy}>
                {busy ? t("saving") : t("save")}
              </button>
            </div>
          </form>
        )}
      </Dialog>

      <Dialog open={Boolean(brand)} onClose={() => setBrand(null)} title={brand?.id ? t("editBrand") : t("newBrand")}>
        {brand && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void saveBrand();
            }}
          >
            <TextField label={t("name")} value={brand.name} onChange={async (name) => setBrand({ ...brand, name })} required maxLength={80} error={errors.name} />
            <TextField label={t("address")} value={brand.slug} onChange={(slug) => setBrand({ ...brand, slug: slug.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} dir="ltr" required hint={t("addressHint")} error={errors.slug} />
            {!brand.slug && brand.name && (
              <button type="button" className="text-sm font-semibold text-primary underline" onClick={async () => setBrand({ ...brand, slug: await slugFor(brand.name, "product") })}>
                {t("slugFromName")}
              </button>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBrand(null)}>
                {t("cancel")}
              </button>
              <button className="btn btn-primary btn-sm" disabled={busy}>
                {busy ? t("saving") : t("save")}
              </button>
            </div>
          </form>
        )}
      </Dialog>

      <ToyPicker open={picking === "toy"} onClose={() => setPicking(null)} toys={toys} onPick={(iconToy) => editing && setEditing({ ...editing, iconToy })} />
      <MediaPicker open={picking === "image"} onClose={() => setPicking(null)} onPick={([m]) => m && editing && setEditing({ ...editing, imageId: m.id, imageUrl: thumbOf(m) })} />
    </>
  );
}
