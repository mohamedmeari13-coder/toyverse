import { adminTitle } from "@/admin/server";
import { Dashboard } from "@/admin/screens/Dashboard";

export const generateMetadata = () => adminTitle("navDashboard");

export default function AdminHome() {
  return <Dashboard />;
}
