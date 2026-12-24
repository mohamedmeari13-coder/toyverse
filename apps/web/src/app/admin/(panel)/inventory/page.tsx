import { Suspense } from "react";
import { adminTitle } from "@/admin/server";
import { Inventory } from "@/admin/screens/Inventory";

export const generateMetadata = () => adminTitle("navInventory");

export default function Page() {
  return (
    <Suspense>
      <Inventory />
    </Suspense>
  );
}
