import { adminTitle } from "@/admin/server";
import { GiftFinderSettings } from "@/admin/screens/Shop";

export const generateMetadata = () => adminTitle("navGiftFinder");

export default function Page() {
  return <GiftFinderSettings />;
}
