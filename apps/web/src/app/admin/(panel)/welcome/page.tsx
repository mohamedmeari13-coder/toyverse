import { adminTitle } from "@/admin/server";
import { Welcome } from "@/admin/screens/Welcome";

export const generateMetadata = () => adminTitle("welcomeTitle");

export default function Page() {
  return <Welcome />;
}
