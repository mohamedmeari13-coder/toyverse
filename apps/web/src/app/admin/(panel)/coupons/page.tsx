import { adminTitle } from "@/admin/server";
import { Coupons } from "@/admin/screens/Marketing";

export const generateMetadata = () => adminTitle("navCoupons");

export default function Page() {
  return <Coupons />;
}
