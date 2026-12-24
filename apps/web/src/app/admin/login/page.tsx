import { Suspense } from "react";
import { adminTitle } from "@/admin/server";
import { LoginForm } from "@/admin/screens/LoginForm";

export const generateMetadata = () => adminTitle("loginGo");

export default function AdminLoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
