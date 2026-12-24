"use client";

import { useState } from "react";
import { PERMISSION_GROUP_LABELS, pickText, type LocalizedText, type PermissionGroup } from "@toyverse/shared";
import { dateTime } from "@/lib/format";
import { adminApi } from "../api";
import { useAdmin } from "../context";
import { Badge, Card, cleanText, Dialog, LangText, Loaded, PageHeader, SelectField, TextField, Toggle, useData, useSubmit } from "../ui";

interface Member {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  jobTitle: string | null;
  role: { id: string; key: string; name: LocalizedText };
  totpEnabled: boolean;
  lastLoginAt: string | null;
}
interface Role {
  id: string;
  key: string;
  name: LocalizedText;
  isSystem: boolean;
  permissions: string[];
  staff: number;
}
interface RolesData {
  roles: Role[];
  groups: { group: PermissionGroup; permissions: { key: string; label: string }[] }[];
}

/** A temporary password that meets the rule (10+ characters, letters and a digit). */
function tempPassword() {
  const abc = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
  const digits = "23456789";
  const pick = (s: string) => s[crypto.getRandomValues(new Uint32Array(1))[0]! % s.length]!;
  return `${Array.from({ length: 8 }, () => pick(abc)).join("")}${pick(digits)}${pick(digits)}${pick(abc)}`;
}

export function Team() {
  const { t, locale, staff } = useAdmin();
  const members = useData<Member[]>("/admin/staff");
  const roles = useData<RolesData>("/admin/roles");
  const [member, setMember] = useState<(Partial<Member> & { roleId: string; password?: string; newPassword?: boolean }) | null>(null);
  const [role, setRole] = useState<(Partial<Role> & { name: LocalizedText; permissions: string[] }) | null>(null);
  const [shownPassword, setShownPassword] = useState<{ email: string; password: string } | null>(null);
  const { busy, errors, run } = useSubmit();

  async function saveMember() {
    if (!member) return;
    const body = {
      name: member.name?.trim(),
      phone: member.phone?.trim() || undefined,
      roleId: member.roleId,
      jobTitle: member.jobTitle?.trim() || undefined,
      ...(member.id ? { isActive: member.isActive } : { email: member.email?.trim() }),
      ...(member.password ? { password: member.password } : {}),
    };
    const ok = await run(() => (member.id ? adminApi(`/admin/staff/${member.id}`, { method: "PATCH", body }) : adminApi("/admin/staff", { method: "POST", body })));
    if (ok !== undefined) {
      if (member.password) setShownPassword({ email: member.email ?? "", password: member.password });
      setMember(null);
      void members.reload();
    }
  }
  async function saveRole() {
    if (!role) return;
    const body = { name: cleanText(role.name), permissions: role.permissions, ...(role.id ? {} : { key: role.key }) };
    const ok = await run(() => (role.id ? adminApi(`/admin/roles/${role.id}`, { method: "PUT", body }) : adminApi("/admin/roles", { method: "POST", body })));
    if (ok !== undefined) {
      setRole(null);
      void roles.reload();
    }
  }

  const roleOptions = (roles.data?.roles ?? []).filter((r) => r.key !== "owner" || staff?.role === "owner").map((r) => ({ value: r.id, label: pickText(r.name, locale) }));

  return (
    <>
      <PageHeader
        title={t("navTeam")}
        subtitle={t("teamIntro")}
        actions={
          <button type="button" className="btn btn-primary btn-sm" disabled={!roles.data} onClick={() => setMember({ name: "", email: "", phone: "", jobTitle: "", roleId: roles.data?.roles.find((r) => r.key === "clerk")?.id ?? roleOptions[0]?.value ?? "", password: tempPassword(), isActive: true })}>
            + {t("addPerson")}
          </button>
        }
      />
      {shownPassword && (
        <div className="card mb-4 p-5 ring-2 ring-pop" role="status">
          <p className="font-bold">{t("tempPasswordOnce")}</p>
          <p className="mt-1 text-sm text-muted" dir="ltr">
            {shownPassword.email}
          </p>
          <p className="num my-2 text-xl font-bold tracking-wider" dir="ltr">
            {shownPassword.password}
          </p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void navigator.clipboard?.writeText(shownPassword.password)}>
              {t("copy")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShownPassword(null)}>
              {t("doneSaved")}
            </button>
          </div>
        </div>
      )}
      <div className="space-y-6">
        <Loaded q={members}>
          {(list) => (
            <div className="card overflow-x-auto">
              <table className="atable">
                <thead>
                  <tr>
                    <th scope="col">{t("name")}</th>
                    <th scope="col">{t("role")}</th>
                    <th scope="col">{t("twoStep")}</th>
                    <th scope="col">{t("lastSignInCol")}</th>
                    <th scope="col">
                      <span className="sr-only">{t("actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((m) => (
                    <tr key={m.id} className={m.isActive ? "" : "opacity-60"}>
                      <td>
                        <span className="font-semibold">{m.name}</span> {!m.isActive && <Badge tone="bad">{t("noAccess")}</Badge>}
                        <span className="block text-xs text-muted" dir="ltr">
                          {m.email}
                        </span>
                        {m.jobTitle && <span className="block text-xs text-muted">{m.jobTitle}</span>}
                      </td>
                      <td>{pickText(m.role.name, locale)}</td>
                      <td>{m.totpEnabled ? <Badge tone="good">{t("on")}</Badge> : <Badge tone="warn">{t("off")}</Badge>}</td>
                      <td className="text-sm text-muted">{m.lastLoginAt ? dateTime(m.lastLoginAt, locale) : t("never")}</td>
                      <td className="text-end">
                        <button type="button" className="btn btn-ghost btn-sm !min-h-9" onClick={() => setMember({ ...m, roleId: m.role.id })}>
                          {t("edit")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Loaded>

        <Card
          title={t("roles")}
          actions={
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRole({ key: "", name: {}, permissions: ["dashboard.view"] })}>
              + {t("newRole")}
            </button>
          }
        >
          <p className="-mt-2 mb-4 text-sm text-muted">{t("rolesHint")}</p>
          <Loaded q={roles}>
            {(d) => (
              <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {d.roles.map((r) => (
                  <li key={r.id} className="rounded-xl border border-line p-4">
                    <p className="flex items-center justify-between gap-2">
                      <span className="font-bold">{pickText(r.name, locale)}</span>
                      <span className="text-xs text-muted">{t("nPeople", { n: r.staff })}</span>
                    </p>
                    <p className="mt-1 text-sm text-muted">{r.key === "owner" ? t("ownerAll") : t("nPermissions", { n: r.permissions.length })}</p>
                    {r.key !== "owner" && (
                      <button type="button" className="mt-2 text-sm font-semibold text-primary underline" onClick={() => setRole({ ...r })}>
                        {t("changePermissions")}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Loaded>
        </Card>
      </div>

      <Dialog open={Boolean(member)} onClose={() => setMember(null)} title={member?.id ? t("editPerson") : t("addPerson")}>
        {member && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void saveMember();
            }}
          >
            <TextField label={t("name")} value={member.name ?? ""} onChange={(name) => setMember({ ...member, name })} required maxLength={100} error={errors.name} />
            {!member.id && <TextField label={t("email")} type="email" dir="ltr" value={member.email ?? ""} onChange={(email) => setMember({ ...member, email })} required maxLength={200} error={errors.email} />}
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label={t("phone")} dir="ltr" inputMode="tel" value={member.phone ?? ""} onChange={(phone) => setMember({ ...member, phone })} maxLength={20} />
              <TextField label={t("jobTitle")} value={member.jobTitle ?? ""} onChange={(jobTitle) => setMember({ ...member, jobTitle })} maxLength={80} />
            </div>
            <SelectField label={t("role")} value={member.roleId} onChange={(roleId) => setMember({ ...member, roleId })} options={roleOptions} error={errors.roleId} />
            {member.id ? (
              <>
                <Toggle label={t("canSignIn")} hint={t("canSignInHint")} checked={member.isActive ?? true} onChange={(isActive) => setMember({ ...member, isActive })} disabled={member.userId === staff?.id} />
                <Toggle label={t("newTempPassword")} hint={t("newTempPasswordHint")} checked={Boolean(member.password)} onChange={(v) => setMember({ ...member, password: v ? tempPassword() : undefined })} />
              </>
            ) : (
              <p className="rounded-xl bg-surface-2 p-3 text-sm">{t("tempPasswordHint")}</p>
            )}
            {errors.password && <p className="text-sm font-semibold text-accent">{errors.password}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMember(null)}>
                {t("cancel")}
              </button>
              <button className="btn btn-primary btn-sm" disabled={busy}>
                {busy ? t("saving") : t("save")}
              </button>
            </div>
          </form>
        )}
      </Dialog>

      <Dialog open={Boolean(role)} onClose={() => setRole(null)} title={role?.id ? t("changePermissions") : t("newRole")} wide>
        {role && roles.data && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void saveRole();
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <LangText label={t("roleName")} value={role.name} onChange={(name) => setRole({ ...role, name })} required maxLength={60} error={errors.name} />
              {!role.id && <TextField label={t("roleKey")} value={role.key ?? ""} onChange={(key) => setRole({ ...role, key: key.toLowerCase().replace(/[^a-z0-9_]/g, "") })} dir="ltr" required maxLength={31} hint={t("roleKeyHint")} error={errors.key} />}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {roles.data.groups.map((g) => {
                const keys = g.permissions.map((p) => p.key);
                const allOn = keys.every((k) => role.permissions.includes(k));
                return (
                  <fieldset key={g.group} className="rounded-xl border border-line p-3">
                    <legend className="px-1 font-semibold">{pickText(PERMISSION_GROUP_LABELS[g.group], locale)}</legend>
                    <label className="mb-1 flex items-center gap-2 text-xs font-semibold text-muted">
                      <input type="checkbox" checked={allOn} onChange={(e) => setRole({ ...role, permissions: e.target.checked ? [...new Set([...role.permissions, ...keys])] : role.permissions.filter((k) => !keys.includes(k)) })} />
                      {t("all")}
                    </label>
                    {g.permissions.map((p) => (
                      <label key={p.key} className="flex items-center gap-2 py-0.5 text-sm">
                        <input type="checkbox" checked={role.permissions.includes(p.key)} onChange={(e) => setRole({ ...role, permissions: e.target.checked ? [...role.permissions, p.key] : role.permissions.filter((k) => k !== p.key) })} />
                        {p.label}
                      </label>
                    ))}
                  </fieldset>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRole(null)}>
                {t("cancel")}
              </button>
              <button className="btn btn-primary btn-sm" disabled={busy}>
                {busy ? t("saving") : t("save")}
              </button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}
