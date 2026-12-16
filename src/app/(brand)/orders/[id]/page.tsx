import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { orderImages } from "@/lib/gallery";
import { StatusBadge } from "@/components/status-badge";

async function OrderPageContent(props: PageProps<"/orders/[id]">) {
  const { id } = await props.params;
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=/orders/${id}`);
  const [order] = await db()
    .select()
    .from(t.orders)
    .where(and(eq(t.orders.id, id), eq(t.orders.orgId, user.orgId)));
  if (!order) notFound();

  const delivered = order.status === "delivered";
  const images = delivered ? await orderImages(order.id, { approvedOnly: true }) : [];

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <div className="mb-6 flex items-center gap-3">
        <h1 className="text-2xl font-semibold">Photoshoot</h1>
        <StatusBadge status={order.status} />
      </div>
      {!delivered && (
        <p className="text-neutral-600">
          Your images are being generated and checked. You&apos;ll get an email when they&apos;re ready.
        </p>
      )}
      {delivered && order.shareToken && (
        <p className="mb-6 text-sm text-neutral-600">
          Share link: <code>/share/{order.shareToken}</code>
        </p>
      )}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {images.map((img) => (
          <a key={img.generationId} href={img.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url} alt="Generated product photo" className="aspect-[2/3] w-full object-cover" />
          </a>
        ))}
      </div>
    </main>
  );
}

export default function OrderPage(props: PageProps<"/orders/[id]">) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-5xl px-6 py-12 text-neutral-500">Loading…</main>}>
      <OrderPageContent {...props} />
    </Suspense>
  );
}
