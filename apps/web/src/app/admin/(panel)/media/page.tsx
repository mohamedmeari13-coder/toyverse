import { adminTitle } from "@/admin/server";
import { Media } from "@/admin/screens/Media";

export const generateMetadata = () => adminTitle("navMedia");

export default function Page() {
  return <Media />;
}
