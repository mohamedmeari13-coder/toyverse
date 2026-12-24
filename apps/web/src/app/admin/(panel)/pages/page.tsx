import { adminTitle } from "@/admin/server";
import { Pages } from "@/admin/screens/Content";

export const generateMetadata = () => adminTitle("navPages");

export default function Page() {
  return <Pages />;
}
