import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import { RegisterForm } from "@/components/account/AuthForms";
import { t } from "@/lib/messages";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: t(locale, "registerTitle"), robots: { index: false } } : {};
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <div className="container-page py-10">
      <div className="card mx-auto max-w-md p-6 sm:p-8">
        <h1 className="mb-6 font-display text-3xl font-extrabold">{t(locale, "registerTitle")}</h1>
        <Suspense>
          <RegisterForm />
        </Suspense>
      </div>
    </div>
  );
}
