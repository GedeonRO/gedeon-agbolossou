import { Suspense, type ReactNode } from "react";
import { LeaveGuard } from "@/components/admin/leave-guard";
import { Sidebar } from "@/components/admin/sidebar";
import { logout } from "@/lib/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";
import { adminHref } from "@/lib/admin/config";

async function Shell({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <>
      <Sidebar base={adminHref()} logout={logout} />
      <LeaveGuard />
      {/* The page makes room for the sidebar, wide or reduced to its icons. */}
      <div className="transition-[padding] duration-200 md:pl-60 nav-collapsed:md:pl-16">
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
      </div>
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
