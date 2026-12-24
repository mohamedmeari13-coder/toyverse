import { Suspense } from "react";
import { adminTitle } from "@/admin/server";
import { Orders } from "@/admin/screens/Orders";

export const generateMetadata = () => adminTitle("navOrders");

export default function Page() {
  return (
    <Suspense>
      <Orders />
    </Suspense>
  );
}
