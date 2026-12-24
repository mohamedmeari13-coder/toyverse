import { adminTitle } from "@/admin/server";
import { Homepage } from "@/admin/screens/Shop";

export const generateMetadata = () => adminTitle("navHome");

export default function Page() {
  return <Homepage />;
}
