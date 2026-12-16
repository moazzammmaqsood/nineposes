import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { StatusBadge } from "@/components/status-badge";

async function OrdersPageContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/orders");
  const [org] = await db().select().from(t.organizations).where(eq(t.organizations.id, user.orgId));
  const orders = await db().select().from(t.orders).where(eq(t.orders.orgId, user.orgId)).orderBy(desc(t.orders.createdAt));

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Your photoshoots</h1>
          <p className="mt-1 text-sm text-muted">
            <span className="font-medium text-brand-600">{org?.creditBalance ?? 0}</span> credits left
          </p>
        </div>
        <Link href="/orders/new" className="btn-primary">
          New photoshoot
        </Link>
      </div>
      {orders.length === 0 ? (
        <div className="card grid place-items-center gap-3 px-6 py-16 text-center">
          <p className="font-medium">No photoshoots yet</p>
          <p className="text-sm text-muted">Upload a garment photo to get your first on-model images.</p>
          <Link href="/orders/new" className="btn-primary mt-2">Start a photoshoot</Link>
        </div>
      ) : (
        <ul className="card divide-y divide-line overflow-hidden">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/orders/${o.id}`} className="flex items-center justify-between px-5 py-4 transition hover:bg-brand-50/50">
                <span className="text-sm font-medium">{o.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
                <StatusBadge status={o.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-5xl px-6 py-12 text-neutral-500">Loading…</main>}>
      <OrdersPageContent />
    </Suspense>
  );
}
