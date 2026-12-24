import { adminTitle } from "@/admin/server";
import { OrderDetail } from "@/admin/screens/OrderDetail";

export const generateMetadata = () => adminTitle("navOrders");

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderDetail key={id} id={id} />;
}
