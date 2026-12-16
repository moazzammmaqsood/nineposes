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
    <main className="mx-auto max-w-4xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Your photoshoots</h1>
          <p className="text-sm text-neutral-600">{org?.creditBalance ?? 0} credits left</p>
        </div>
        <Link href="/orders/new" className="rounded-md bg-neutral-900 px-4 py-2 text-white">
          New photoshoot
        </Link>
      </div>
      {orders.length === 0 ? (
        <p className="text-neutral-600">No photoshoots yet.</p>
      ) : (
        <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/orders/${o.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-neutral-50">
                <span>{o.createdAt.toLocaleDateString("en-GB")}</span>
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
