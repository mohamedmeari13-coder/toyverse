import { Suspense } from "react";
import { adminTitle } from "@/admin/server";
import { Customers } from "@/admin/screens/Customers";

export const generateMetadata = () => adminTitle("navCustomers");

export default function Page() {
  return (
    <Suspense>
      <Customers />
    </Suspense>
  );
}
