import { adminTitle } from "@/admin/server";
import { Settings } from "@/admin/screens/Settings";

export const generateMetadata = () => adminTitle("navSettings");

export default function Page() {
  return <Settings />;
}
