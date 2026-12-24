import { adminTitle } from "@/admin/server";
import { CustomerDetail } from "@/admin/screens/Customers";

export const generateMetadata = () => adminTitle("navCustomers");

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CustomerDetail key={id} id={id} />;
}
