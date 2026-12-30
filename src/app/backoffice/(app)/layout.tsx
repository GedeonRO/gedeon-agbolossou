import { Suspense, type ReactNode } from "react";
import { AdminNav } from "@/components/admin/admin-nav";
import { requireAdmin } from "@/lib/admin/auth";
import { adminHref } from "@/lib/admin/config";

async function Shell({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <>
      <AdminNav base={adminHref()} />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </>
  );
}

// The signed-in part of the admin. This layout only draws the navigation: each
// page checks the session itself.
export default function AdminLayout({ children }: LayoutProps<"/backoffice">) {
  return (
    <Suspense fallback={null}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
