import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/login-form";
import { isAdmin } from "@/lib/admin/auth";
import { adminHref } from "@/lib/admin/config";

async function LoginGate() {
  if (await isAdmin()) redirect(adminHref());
  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <main className="grid min-h-svh place-items-center px-4">
      <Suspense fallback={null}>
        <LoginGate />
      </Suspense>
    </main>
  );
}
