import { Suspense } from "react";
import { adminTitle } from "@/admin/server";
import { Audit } from "@/admin/screens/System";

export const generateMetadata = () => adminTitle("navAudit");

export default function Page() {
  return (
    <Suspense>
      <Audit />
    </Suspense>
  );
}
