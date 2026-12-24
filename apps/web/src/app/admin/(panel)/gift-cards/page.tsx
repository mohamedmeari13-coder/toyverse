import { adminTitle } from "@/admin/server";
import { GiftCards } from "@/admin/screens/Marketing";

export const generateMetadata = () => adminTitle("navGiftCards");

export default function Page() {
  return <GiftCards />;
}
