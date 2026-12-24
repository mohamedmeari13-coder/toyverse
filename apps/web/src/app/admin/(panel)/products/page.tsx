import { Suspense } from "react";
import { adminTitle } from "@/admin/server";
import { Products } from "@/admin/screens/Products";

export const generateMetadata = () => adminTitle("navProducts");

export default function Page() {
  return (
    <Suspense>
      <Products />
    </Suspense>
  );
}
