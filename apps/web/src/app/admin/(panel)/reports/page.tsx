import { adminTitle } from "@/admin/server";
import { Reports } from "@/admin/screens/Reports";

export const generateMetadata = () => adminTitle("navReports");

export default function Page() {
  return <Reports />;
}
