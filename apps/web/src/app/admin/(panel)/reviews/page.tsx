import { adminTitle } from "@/admin/server";
import { Reviews } from "@/admin/screens/Reviews";

export const generateMetadata = () => adminTitle("navReviews");

export default function Page() {
  return <Reviews />;
}
