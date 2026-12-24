import { adminTitle } from "@/admin/server";
import { SystemScreen } from "@/admin/screens/System";

export const generateMetadata = () => adminTitle("navSystem");

export default function Page() {
  return <SystemScreen />;
}
