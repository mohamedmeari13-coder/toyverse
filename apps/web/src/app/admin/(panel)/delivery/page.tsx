import { adminTitle } from "@/admin/server";
import { Delivery } from "@/admin/screens/Content";

export const generateMetadata = () => adminTitle("navDelivery");

export default function Page() {
  return <Delivery />;
}
