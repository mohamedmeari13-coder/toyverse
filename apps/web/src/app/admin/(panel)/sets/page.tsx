import { adminTitle } from "@/admin/server";
import { Sets } from "@/admin/screens/Sets";

export const generateMetadata = () => adminTitle("navSets");

export default function Page() {
  return <Sets />;
}
