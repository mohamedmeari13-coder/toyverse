import { adminTitle } from "@/admin/server";
import { Categories } from "@/admin/screens/Categories";

export const generateMetadata = () => adminTitle("navCategories");

export default function Page() {
  return <Categories />;
}
