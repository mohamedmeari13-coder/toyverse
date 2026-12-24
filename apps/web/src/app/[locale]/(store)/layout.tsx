import { isLocale } from "@toyverse/shared";
import { notFound } from "next/navigation";
import { CartDrawer } from "@/components/store/CartDrawer";
import { Footer } from "@/components/store/Footer";
import { Header } from "@/components/store/Header";
import { Toast } from "@/components/store/Toast";
import { getCategories, getSettings, isPreview } from "@/lib/server-api";

export default async function StoreLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [settings, categories, preview] = await Promise.all([getSettings(locale), getCategories(locale), isPreview()]);
  return (
    <>
      <Header locale={locale} settings={settings} categories={categories} preview={preview} />
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <Footer locale={locale} settings={settings} categories={categories} />
      <CartDrawer />
      <Toast />
    </>
  );
}
