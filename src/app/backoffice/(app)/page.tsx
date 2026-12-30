import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";

async function Overview() {
  await requireAdmin();
  return (
    <>
      <h1 className="font-display text-3xl font-semibold tracking-tight">Vue d&apos;ensemble</h1>
      <p className="mt-4 text-muted">Pas encore de données.</p>
    </>
  );
}

export default function OverviewPage() {
  return (
    <Suspense fallback={null}>
      <Overview />
    </Suspense>
  );
}
