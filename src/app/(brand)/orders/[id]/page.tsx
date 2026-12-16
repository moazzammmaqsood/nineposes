import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { orderImages } from "@/lib/gallery";
import { StatusBadge } from "@/components/status-badge";
import { reviewImage } from "./actions";

async function OrderPageContent(props: PageProps<"/orders/[id]">) {
  const { id } = await props.params;
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=/orders/${id}`);
  const [order] = await db()
    .select()
    .from(t.orders)
    .where(and(eq(t.orders.id, id), eq(t.orders.orgId, user.orgId)));
  if (!order) notFound();

  const images = await orderImages(order.id);
  const working = order.status === "submitted" || order.status === "processing";

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <div className="mb-6 flex items-center gap-3">
        <h1 className="text-2xl font-semibold">Photoshoot</h1>
        <StatusBadge status={order.status} />
      </div>
      {working && <p className="mb-6 text-neutral-600">Your images are being generated. They appear here as they finish.</p>}
      {order.status === "needs_attention" && (
        <p className="mb-6 text-amber-700">We couldn&apos;t generate these images. Your credits have been refunded.</p>
      )}
      {order.status === "delivered" && (
        <p className="mb-6 text-sm text-neutral-600">
          Approve the images you like, or ask for a redo (2 free per image).
          {order.shareToken && (
            <>
              {" "}
              Share link: <code>/share/{order.shareToken}</code>
            </>
          )}
        </p>
      )}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {images.map((img) => (
          <figure key={img.generationId} className="overflow-hidden rounded-lg border border-neutral-200 bg-white">
            <a href={img.url} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="Generated product photo" className="aspect-[2/3] w-full object-cover" />
            </a>
            <figcaption className="flex items-center justify-end gap-2 p-2 text-sm">
              {img.decision === "approve" ? (
                <span className="font-medium text-green-700">Approved</span>
              ) : (
                <>
                  <form action={reviewImage.bind(null, img.generationId, "reject")}>
                    <button className="rounded border border-neutral-300 px-3 py-1">Redo</button>
                  </form>
                  <form action={reviewImage.bind(null, img.generationId, "approve")}>
                    <button className="rounded bg-neutral-900 px-3 py-1 text-white">Approve</button>
                  </form>
                </>
              )}
            </figcaption>
          </figure>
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
