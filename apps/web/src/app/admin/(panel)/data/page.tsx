import { adminTitle } from "@/admin/server";
import { DataScreen } from "@/admin/screens/Data";

export const generateMetadata = () => adminTitle("navData");

export default function Page() {
  return <DataScreen />;
}
