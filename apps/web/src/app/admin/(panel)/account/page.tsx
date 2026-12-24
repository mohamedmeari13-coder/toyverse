import { adminTitle } from "@/admin/server";
import { Account } from "@/admin/screens/Account";

export const generateMetadata = () => adminTitle("myAccount");

export default function Page() {
  return <Account />;
}
