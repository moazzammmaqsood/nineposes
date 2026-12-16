import { Suspense } from "react";
import { notFound } from "next/navigation";
import { inArray } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { orderImages } from "@/lib/gallery";
import { StatusBadge } from "@/components/status-badge";
import { deliverOrder, reviewImage } from "./actions";

async function ReviewPageContent() {
  const user = await getCurrentUser();
  if (user?.role !== "admin") notFound();

  const orders = await db()
    .select()
    .from(t.orders)
    .where(inArray(t.orders.status, ["in_review", "needs_attention", "processing"]))
    .orderBy(t.orders.submittedAt);

  const withImages = await Promise.all(orders.map(async (o) => ({ order: o, images: await orderImages(o.id) })));

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <h1 className="mb-8 text-2xl font-semibold">Review queue</h1>
      {withImages.length === 0 && <p className="text-neutral-600">Nothing to review.</p>}
      {withImages.map(({ order, images }) => (
        <section key={order.id} className="mb-12">
          <div className="mb-4 flex items-center gap-3">
            <h2 className="font-medium">Order {order.id.slice(0, 8)}</h2>
            <StatusBadge status={order.status} />
            <form action={deliverOrder.bind(null, order.id)} className="ml-auto">
              <button className="rounded-md bg-neutral-900 px-4 py-2 text-sm text-white">Deliver order</button>
            </form>
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {images.map((img) => (
              <figure key={img.generationId} className="overflow-hidden rounded-lg border border-neutral-200 bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt="Generated image to review" className="aspect-[2/3] w-full object-cover" />
                <figcaption className="flex items-center justify-between gap-2 p-2 text-xs">
                  <span>{img.faceScore != null ? `Face ${img.faceScore.toFixed(0)}` : "No face check"}</span>
                  {img.decision ? (
                    <span className="font-medium">{img.decision === "approve" ? "Approved" : "Rejected"}</span>
                  ) : (
                    <span className="flex gap-1">
                      <form action={reviewImage.bind(null, img.generationId, "approve", undefined)}>
                        <button className="rounded bg-green-700 px-2 py-1 text-white">Approve</button>
                      </form>
                      <form action={reviewImage.bind(null, img.generationId, "reject", "Rejected in review")}>
                        <button className="rounded bg-red-700 px-2 py-1 text-white">Redo</button>
                      </form>
                    </span>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}

export default function ReviewPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-5xl px-6 py-12 text-neutral-500">Loading…</main>}>
      <ReviewPageContent />
    </Suspense>
  );
}
