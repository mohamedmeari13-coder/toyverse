"use client";

import { parsePhone } from "@toyverse/shared";
import { useAdmin } from "../context";
import { SettingCard, useSettings } from "../settings";
import { ErrorBox, LangText, Loading, MoneyField, NumberField, PageHeader, TextField, Toggle } from "../ui";

export function Settings() {
  const { t } = useAdmin();
  const { all, error, refresh } = useSettings();
  if (error && !all) return <ErrorBox error={error} retry={refresh} />;
  if (!all) return <Loading />;
  const phoneHint = (v: string) => (v && !parsePhone(v) ? t("phoneCheck") : undefined);

  return (
    <>
      <PageHeader title={t("navSettings")} subtitle={t("settingsIntro")} />
      <div className="grid gap-6 xl:grid-cols-2">
        <SettingCard k="store" value={all.store} title={t("shopDetails")} intro={t("shopDetailsIntro")}>
          {(d, patch, e) => (
            <div className="space-y-4">
              <LangText label={t("shopName")} value={d.name} onChange={(name) => patch({ name })} maxLength={80} required error={e.name} />
              <LangText label={t("tagline")} value={d.tagline} onChange={(tagline) => patch({ tagline })} maxLength={160} />
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField label={t("legalName")} value={d.legalName} onChange={(legalName) => patch({ legalName })} maxLength={120} hint={t("legalNameHint")} />
                <TextField label={t("companyNumber")} value={d.companyNumber} onChange={(companyNumber) => patch({ companyNumber })} maxLength={20} dir="ltr" inputMode="numeric" hint={t("companyNumberHint")} />
                <TextField label={t("phone")} value={d.phone} onChange={(phone) => patch({ phone })} dir="ltr" inputMode="tel" maxLength={30} error={phoneHint(d.phone)} />
                <TextField label="WhatsApp" value={d.whatsapp} onChange={(whatsapp) => patch({ whatsapp })} dir="ltr" inputMode="tel" maxLength={30} hint={t("whatsappHint")} error={phoneHint(d.whatsapp)} />
                <TextField label={t("email")} value={d.email} onChange={(email) => patch({ email })} dir="ltr" type="email" maxLength={120} />
              </div>
              <LangText label={t("shopAddress")} value={d.address} onChange={(address) => patch({ address })} maxLength={200} />
              <LangText label={t("city")} value={d.city} onChange={(city) => patch({ city })} maxLength={80} />
              <LangText label={t("openingHours")} value={d.hours} onChange={(hours) => patch({ hours })} multiline rows={3} maxLength={300} hint={t("openingHoursHint")} />
              <div className="grid gap-3 sm:grid-cols-2">
                <NumberField label={t("latitude")} value={d.latitude} onChange={(latitude) => patch({ latitude })} step={0.000001} min={-90} max={90} hint={t("mapPinHint")} />
                <NumberField label={t("longitude")} value={d.longitude} onChange={(longitude) => patch({ longitude })} step={0.000001} min={-180} max={180} />
                <TextField label="Instagram" value={d.instagram} onChange={(instagram) => patch({ instagram })} dir="ltr" maxLength={120} placeholder="https://instagram.com/…" />
                <TextField label="Facebook" value={d.facebook} onChange={(facebook) => patch({ facebook })} dir="ltr" maxLength={120} placeholder="https://facebook.com/…" />
              </div>
              <Toggle label={t("demoBanner")} hint={t("demoBannerHint")} checked={d.demoBanner} onChange={(demoBanner) => patch({ demoBanner })} />
            </div>
          )}
        </SettingCard>

        <div className="space-y-6">
          <SettingCard k="checkout" value={all.checkout} title={t("checkoutPayment")} intro={t("checkoutIntro")}>
            {(d, patch) => (
              <div className="divide-y divide-line">
                <div className="pb-3">
                  <Toggle label={t("delivery")} hint={t("deliveryToggleHint")} checked={d.delivery} onChange={(delivery) => patch({ delivery })} />
                  <Toggle label={t("pickup")} hint={t("pickupToggleHint")} checked={d.pickup} onChange={(pickup) => patch({ pickup })} />
                  <Toggle label={t("guestCheckout")} hint={t("guestCheckoutHint")} checked={d.guestCheckout} onChange={(guestCheckout) => patch({ guestCheckout })} />
                </div>
                <div className="py-3">
                  <Toggle label={t("onlinePayment")} hint={t("onlinePaymentHint")} checked={d.onlinePayment} onChange={(onlinePayment) => patch({ onlinePayment })} />
                  {d.onlinePayment && <NumberField label={t("maxInstallments")} value={d.maxInstallments} onChange={(v) => patch({ maxInstallments: v ?? 1 })} min={1} max={12} hint={t("maxInstallmentsHint")} />}
                  <div className="mt-2">
                    <NumberField label={t("holdMinutes")} value={d.holdMinutes} onChange={(v) => patch({ holdMinutes: v ?? 30 })} min={5} max={240} suffix={t("minutes")} hint={t("holdMinutesHint")} />
                  </div>
                </div>
                <div className="py-3">
                  <Toggle label={t("cashOnDelivery")} hint={t("cashOnDeliveryHint")} checked={d.cashOnDelivery} onChange={(cashOnDelivery) => patch({ cashOnDelivery })} />
                  {d.cashOnDelivery && (
                    <div className="mt-2 grid gap-3 sm:grid-cols-2">
                      <MoneyField label={t("codFee")} value={d.codFeeMinor} onChange={(v) => patch({ codFeeMinor: v ?? 0 })} />
                      <MoneyField label={t("codMax")} value={d.codMaxMinor} onChange={(v) => patch({ codMaxMinor: v ?? 0 })} hint={t("zeroNoLimit")} />
                    </div>
                  )}
                  <Toggle label={t("whatsappOrdering")} hint={t("whatsappOrderingHint")} checked={d.whatsappOrdering} onChange={(whatsappOrdering) => patch({ whatsappOrdering })} />
                </div>
                <div className="pt-3">
                  <Toggle label={t("giftWrap")} hint={t("giftWrapHint")} checked={d.giftWrap} onChange={(giftWrap) => patch({ giftWrap })} />
                  <div className="mt-2 grid gap-3 sm:grid-cols-3">
                    {d.giftWrap && <MoneyField label={t("giftWrapPrice")} value={d.giftWrapMinor} onChange={(v) => patch({ giftWrapMinor: v ?? 0 })} hint={t("zeroFree")} />}
                    <MoneyField label={t("minOrder")} value={d.minOrderMinor} onChange={(v) => patch({ minOrderMinor: v ?? 0 })} hint={t("zeroNoLimit")} />
                    <NumberField label={t("returnDays")} value={d.returnDays} onChange={(v) => patch({ returnDays: v ?? 14 })} min={0} max={365} suffix={t("days")} hint={t("returnDaysHint")} />
                  </div>
                </div>
              </div>
            )}
          </SettingCard>

          <SettingCard k="tax" value={all.tax} title={t("vat")} intro={t("vatIntro")}>
            {(d, patch) => <NumberField label={t("vatPercent")} value={d.vatPercent} onChange={(v) => patch({ vatPercent: v ?? 18 })} min={0} max={50} step={0.1} suffix="%" hint={t("vatHint")} />}
          </SettingCard>

          <SettingCard k="notifications" value={all.notifications} title={t("alerts")}>
            {(d, patch) => (
              <div className="space-y-2">
                <TextField label={t("ownerEmail")} value={d.ownerEmail} onChange={(ownerEmail) => patch({ ownerEmail })} type="email" dir="ltr" maxLength={120} hint={t("ownerEmailHint")} />
                <Toggle label={t("newOrderAlerts")} checked={d.newOrderAlerts} onChange={(newOrderAlerts) => patch({ newOrderAlerts })} />
                <Toggle label={t("lowStockAlerts")} checked={d.lowStockAlerts} onChange={(lowStockAlerts) => patch({ lowStockAlerts })} />
                <NumberField label={t("lowStockThreshold")} value={d.lowStockThreshold} onChange={(v) => patch({ lowStockThreshold: v ?? 3 })} min={0} max={1000} hint={t("lowStockThresholdHint")} />
              </div>
            )}
          </SettingCard>

          <SettingCard k="seo" value={all.seo} title={t("seoTitle")} intro={t("seoShopIntro")}>
            {(d, patch) => (
              <div className="space-y-3">
                <LangText label={t("seoPageTitle")} value={d.title} onChange={(title) => patch({ title })} maxLength={80} />
                <LangText label={t("seoDescription")} value={d.description} onChange={(description) => patch({ description })} multiline rows={2} maxLength={200} />
              </div>
            )}
          </SettingCard>

          <SettingCard k="analytics" value={all.analytics} title={t("visitCounts")}>
            {(d, patch) => <Toggle label={t("visitCountsOn")} hint={t("visitCountsHint")} checked={d.enabled} onChange={(enabled) => patch({ enabled })} />}
          </SettingCard>
        </div>
      </div>
    </>
  );
}
