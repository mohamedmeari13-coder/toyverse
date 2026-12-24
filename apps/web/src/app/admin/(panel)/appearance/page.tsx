import { adminTitle } from "@/admin/server";
import { Appearance } from "@/admin/screens/Shop";

export const generateMetadata = () => adminTitle("navAppearance");

export default function Page() {
  return <Appearance />;
}
