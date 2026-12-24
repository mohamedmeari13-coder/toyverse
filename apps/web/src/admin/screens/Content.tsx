"use client";

import { useState } from "react";
import { pickText, slugify, type LocalizedText } from "@toyverse/shared";
import { money } from "@/lib/format";
import { adminApi } from "../api";
import { useAdmin } from "../context";
import { Badge, Card, cleanText, Dialog, Empty, LangText, Loaded, MoneyField, NumberField, PageHeader, TextField, Toggle, useData, useSubmit } from "../ui";

interface Zone {
  id?: string;
  name: LocalizedText;
  cities: string[];
  feeMinor: number;
  freeOverMinor: number | null;
  etaDaysMin: number;
  etaDaysMax: number;
  codAllowed: boolean;
  isActive: boolean;
  sortOrder: number;
}
interface Pickup {
  id?: string;
  name: LocalizedText;
  address: LocalizedText;
  phone: string | null;
  hours: LocalizedText | null;
  mapUrl: string | null;
  isActive: boolean;
  sortOrder: number;
}

export function Delivery() {
  const { t, locale } = useAdmin();
  const zones = useData<Zone[]>("/admin/delivery-zones");
  const points = useData<Pickup[]>("/admin/pickup-locations");
  const [zone, setZone] = useState<(Zone & { citiesText: string }) | null>(null);
  const [point, setPoint] = useState<Pickup | null>(null);
  const { busy, errors, run } = useSubmit();

  async function saveZone() {
    if (!zone) return;
    const { id, citiesText, ...rest } = zone;
    const body = {
      ...rest,
      name: cleanText(rest.name),
      cities: citiesText
        .split(/[\n,،]/)
        .map((c) => c.trim())
        .filter(Boolean),
    };
    const ok = await run(() => (id ? adminApi(`/admin/delivery-zones/${id}`, { method: "PUT", body }) : adminApi("/admin/delivery-zones", { method: "POST", body })));
    if (ok !== undefined) {
      setZone(null);
      void zones.reload();
    }
  }
  async function savePoint() {
    if (!point) return;
    const { id, ...rest } = point;
    const body = { ...rest, name: cleanText(rest.name), address: cleanText(rest.address), hours: cleanText(rest.hours ?? {}) ?? undefined, phone: rest.phone?.trim() || null, mapUrl: rest.mapUrl?.trim() || null };
    const ok = await run(() => (id ? adminApi(`/admin/pickup-locations/${id}`, { method: "PUT", body }) : adminApi("/admin/pickup-locations", { method: "POST", body })));
    if (ok !== undefined) {
      setPoint(null);
      void points.reload();
    }
  }

  return (
    <>
      <PageHeader title={t("navDelivery")} subtitle={t("deliveryIntro")} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card
          title={t("deliveryAreas")}
          actions={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setZone({ name: {}, cities: [], citiesText: "", feeMinor: 2500, freeOverMinor: null, etaDaysMin: 1, etaDaysMax: 3, codAllowed: true, isActive: true, sortOrder: (zones.data?.length ?? 0) * 10 })}>
              + {t("addArea")}
            </button>
          }
        >
          <p className="-mt-2 mb-4 text-sm text-muted">{t("deliveryAreasHint")}</p>
          <Loaded q={zones}>
            {(list) =>
              list.length === 0 ? (
                <Empty>{t("noAreas")}</Empty>
              ) : (
                <ul className="divide-y divide-line">
                  {list.map((z) => (
                    <li key={z.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2 font-semibold">
                          {pickText(z.name, locale)}
                          {!z.isActive && <Badge>{t("inactive")}</Badge>}
                          {z.codAllowed && <Badge tone="info">{t("cashOk")}</Badge>}
                        </span>
                        <span className="block text-sm text-muted">{z.cities.includes("*") ? t("everywhereElse") : z.cities.slice(0, 8).join(" · ") + (z.cities.length > 8 ? ` +${z.cities.length - 8}` : "")}</span>
                        <span className="block text-sm">
                          {z.feeMinor ? money(z.feeMinor, locale) : t("free")}
                          {z.freeOverMinor ? ` · ${t("freeOverN", { n: money(z.freeOverMinor, locale) })}` : ""} · {t("etaDays", { min: z.etaDaysMin, max: z.etaDaysMax })}
                        </span>
                      </span>
                      <button type="button" className="btn btn-ghost btn-sm !min-h-9" onClick={() => setZone({ ...z, citiesText: z.cities.join("\n") })}>
                        {t("edit")}
                      </button>
                    </li>
                  ))}
                </ul>
              )
            }
          </Loaded>
        </Card>
        <Card
          title={t("pickupPoints")}
          actions={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setPoint({ name: {}, address: {}, phone: "", hours: {}, mapUrl: "", isActive: true, sortOrder: (points.data?.length ?? 0) * 10 })}>
              + {t("addPoint")}
            </button>
          }
        >
          <Loaded q={points}>
            {(list) =>
              list.length === 0 ? (
                <Empty>{t("noPoints")}</Empty>
              ) : (
                <ul className="divide-y divide-line">
                  {list.map((p) => (
                    <li key={p.id} className="flex items-start justify-between gap-3 py-3">
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 font-semibold">
                          {pickText(p.name, locale)} {!p.isActive && <Badge>{t("inactive")}</Badge>}
                        </span>
                        <span className="block text-sm text-muted">{pickText(p.address, locale)}</span>
                        {p.hours && <span className="block whitespace-pre-line text-xs text-muted">{pickText(p.hours, locale)}</span>}
                      </span>
                      <button type="button" className="btn btn-ghost btn-sm !min-h-9" onClick={() => setPoint({ ...p, hours: p.hours ?? {}, phone: p.phone ?? "", mapUrl: p.mapUrl ?? "" })}>
                        {t("edit")}
                      </button>
                    </li>
                  ))}
                </ul>
              )
            }
          </Loaded>
        </Card>
      </div>

      <Dialog open={Boolean(zone)} onClose={() => setZone(null)} title={zone?.id ? t("editArea") : t("addArea")} wide>
        {zone && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void saveZone();
            }}
          >
            <LangText label={t("name")} value={zone.name} onChange={(name) => setZone({ ...zone, name })} required maxLength={80} error={errors.name} />
            <label className="field">
              <span>{t("citiesInArea")}</span>
              <textarea className="input" rows={4} value={zone.citiesText} onChange={(e) => setZone({ ...zone, citiesText: e.target.value })} aria-describedby="cities-hint" />
              <small id="cities-hint" className="text-xs text-muted">
                {t("citiesHint")}
              </small>
              {errors.cities && <small className="font-semibold text-accent">{errors.cities}</small>}
            </label>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <MoneyField label={t("deliveryFee")} value={zone.feeMinor} onChange={(v) => setZone({ ...zone, feeMinor: v ?? 0 })} />
              <MoneyField label={t("freeOver")} value={zone.freeOverMinor} onChange={(freeOverMinor) => setZone({ ...zone, freeOverMinor })} hint={t("emptyNever")} />
              <NumberField label={t("etaMin")} value={zone.etaDaysMin} onChange={(v) => setZone({ ...zone, etaDaysMin: v ?? 0 })} min={0} max={30} suffix={t("days")} />
              <NumberField label={t("etaMax")} value={zone.etaDaysMax} onChange={(v) => setZone({ ...zone, etaDaysMax: v ?? 0 })} min={0} max={60} suffix={t("days")} error={errors.etaDaysMax} />
            </div>
            <Toggle label={t("cashOnDelivery")} hint={t("codAreaHint")} checked={zone.codAllowed} onChange={(codAllowed) => setZone({ ...zone, codAllowed })} />
            <Toggle label={t("areaOn")} checked={zone.isActive} onChange={(isActive) => setZone({ ...zone, isActive })} />
            <DialogButtons busy={busy} onCancel={() => setZone(null)} />
          </form>
        )}
      </Dialog>

      <Dialog open={Boolean(point)} onClose={() => setPoint(null)} title={point?.id ? t("editPoint") : t("addPoint")}>
        {point && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void savePoint();
            }}
          >
            <LangText label={t("name")} value={point.name} onChange={(name) => setPoint({ ...point, name })} required maxLength={80} error={errors.name} />
            <LangText label={t("shopAddress")} value={point.address} onChange={(address) => setPoint({ ...point, address })} required maxLength={200} error={errors.address} />
            <LangText label={t("openingHours")} value={point.hours} onChange={(hours) => setPoint({ ...point, hours })} multiline rows={3} maxLength={300} />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label={t("phone")} value={point.phone ?? ""} onChange={(phone) => setPoint({ ...point, phone })} dir="ltr" inputMode="tel" maxLength={20} />
              <TextField label={t("mapLink")} value={point.mapUrl ?? ""} onChange={(mapUrl) => setPoint({ ...point, mapUrl })} dir="ltr" type="url" maxLength={500} placeholder="https://maps.google.com/…" error={errors.mapUrl} />
            </div>
            <Toggle label={t("pointOn")} checked={point.isActive} onChange={(isActive) => setPoint({ ...point, isActive })} />
            <DialogButtons busy={busy} onCancel={() => setPoint(null)} />
          </form>
        )}
      </Dialog>
    </>
  );
}

function DialogButtons({ busy, onCancel }: { busy: boolean; onCancel: () => void }) {
  const { t } = useAdmin();
  return (
    <div className="flex justify-end gap-2">
      <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
        {t("cancel")}
      </button>
      <button className="btn btn-primary btn-sm" disabled={busy}>
        {busy ? t("saving") : t("save")}
      </button>
    </div>
  );
}

interface InfoPage {
  id?: string;
  slug: string;
  title: LocalizedText;
  body: LocalizedText;
  isPublished: boolean;
  updatedAt?: string;
}

export function Pages() {
  const { t, locale } = useAdmin();
  const q = useData<InfoPage[]>("/admin/pages");
  const [page, setPage] = useState<InfoPage | null>(null);
  const [deleting, setDeleting] = useState<InfoPage | null>(null);
  const { busy, errors, run } = useSubmit();

  async function save() {
    if (!page) return;
    const { id, updatedAt: _u, ...rest } = page;
    const body = { slug: rest.slug, title: cleanText(rest.title), body: cleanText(rest.body), isPublished: rest.isPublished };
    const ok = await run(() => (id ? adminApi(`/admin/pages/${id}`, { method: "PUT", body }) : adminApi("/admin/pages", { method: "POST", body })));
    if (ok !== undefined) {
      setPage(null);
      void q.reload();
    }
  }
  async function remove() {
    if (!deleting?.id) return;
    const ok = await run(() => adminApi(`/admin/pages/${deleting.id}`, { method: "DELETE" }), "deleted");
    if (ok !== undefined) {
      setDeleting(null);
      void q.reload();
    }
  }
  function makeSlug() {
    if (!page) return;
    const slug = slugify(page.title.en || page.title.he || page.title.ar || "");
    if (slug) setPage({ ...page, slug });
  }

  return (
    <>
      <PageHeader
        title={t("navPages")}
        subtitle={t("pagesIntro")}
        actions={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setPage({ slug: "", title: {}, body: {}, isPublished: true })}>
            + {t("newPage")}
          </button>
        }
      />
      <Loaded q={q}>
        {(list) =>
          list.length === 0 ? (
            <Empty />
          ) : (
            <div className="card overflow-x-auto">
              <table className="atable">
                <thead>
                  <tr>
                    <th scope="col">{t("pageTitle")}</th>
                    <th scope="col">{t("address")}</th>
                    <th scope="col">{t("status")}</th>
                    <th scope="col">
                      <span className="sr-only">{t("actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((p) => (
                    <tr key={p.id}>
                      <td className="font-semibold">{pickText(p.title, locale)}</td>
                      <td>
                        <a className="num text-sm text-primary underline" href={`/${locale}/info/${p.slug}`} target="_blank" rel="noopener" dir="ltr">
                          /info/{p.slug}
                        </a>
                      </td>
                      <td>{p.isPublished ? <Badge tone="good">{t("published")}</Badge> : <Badge>{t("hidden")}</Badge>}</td>
                      <td className="whitespace-nowrap text-end">
                        <button type="button" className="btn btn-ghost btn-sm !min-h-9" onClick={() => setPage(p)}>
                          {t("edit")}
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm !min-h-9 text-accent" onClick={() => setDeleting(p)}>
                          {t("delete")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      </Loaded>

      <Dialog open={Boolean(page)} onClose={() => setPage(null)} title={page?.id ? t("editPage") : t("newPage")} wide>
        {page && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <LangText label={t("pageTitle")} value={page.title} onChange={(title) => setPage({ ...page, title })} required maxLength={120} error={errors.title} />
            <div className="flex items-end gap-2">
              <TextField className="flex-1" label={t("slug")} value={page.slug} onChange={(slug) => setPage({ ...page, slug: slug.toLowerCase() })} dir="ltr" required maxLength={80} hint={t("slugHint")} error={errors.slug} />
              <button type="button" className="btn btn-ghost btn-sm mb-6" onClick={makeSlug}>
                {t("makeFromName")}
              </button>
            </div>
            <LangText label={t("pageBody")} value={page.body} onChange={(body) => setPage({ ...page, body })} multiline rows={14} required maxLength={40000} hint={t("pageBodyHint")} error={errors.body} />
            <Toggle label={t("pageVisible")} checked={page.isPublished} onChange={(isPublished) => setPage({ ...page, isPublished })} />
            <DialogButtons busy={busy} onCancel={() => setPage(null)} />
          </form>
        )}
      </Dialog>

      <Dialog open={Boolean(deleting)} onClose={() => setDeleting(null)} title={t("deletePageQ")}>
        {deleting && (
          <div className="space-y-4">
            <p>{t("deletePageText", { name: pickText(deleting.title, locale) })}</p>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDeleting(null)}>
                {t("cancel")}
              </button>
              <button type="button" className="btn btn-accent btn-sm" disabled={busy} onClick={remove}>
                {t("delete")}
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
