import { adminTitle } from "@/admin/server";
import { ProductEditor } from "@/admin/screens/ProductEditor";

export const generateMetadata = () => adminTitle("navProducts");

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProductEditor key={id} id={id === "new" ? null : id} />;
}
