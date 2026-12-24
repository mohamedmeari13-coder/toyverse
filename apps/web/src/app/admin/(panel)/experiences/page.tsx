import { adminTitle } from "@/admin/server";
import { Experiences } from "@/admin/screens/Shop";

export const generateMetadata = () => adminTitle("navExperiences");

export default function Page() {
  return <Experiences />;
}
