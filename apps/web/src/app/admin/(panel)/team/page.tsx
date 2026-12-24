import { adminTitle } from "@/admin/server";
import { Team } from "@/admin/screens/Team";

export const generateMetadata = () => adminTitle("navTeam");

export default function Page() {
  return <Team />;
}
