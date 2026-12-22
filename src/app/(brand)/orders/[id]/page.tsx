import { SITE_URL } from "@/lib/site";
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
        <h1 className="text-3xl font-semibold tracking-tight">Photoshoot</h1>
        <StatusBadge status={order.status} />
      </div>
      {working && <p className="mb-6 flex items-center gap-2 text-muted"><span className="size-2 animate-pulse rounded-full bg-brand-500" />Your images are being generated. They appear here as they finish.</p>}
      {order.status === "needs_attention" && (
        <p className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">We couldn&apos;t generate these images. Your credits have been refunded.</p>
      )}
      {order.status === "delivered" && (
        <p className="mb-6 text-sm text-muted">
          Approve the images you like, or ask for a redo (2 free per image). Each model has 24 hours to review images of
          themselves; until then you see a watermarked preview.
          {order.shareToken && (
            <>
              {" "}
              Share link: <code>{`${SITE_URL}/share/${order.shareToken}`}</code>
            </>
          )}
        </p>
      )}
      <div className="grid grid-cols-2 gap-5 md:grid-cols-3">
        {images.map((img) => (
          <figure key={img.generationId} className="card overflow-hidden">
            <div className="relative">
              {img.url ? (
                img.access === "unlocked" ? (
                  <a href={img.url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt="Generated product photo" className="aspect-[2/3] w-full object-cover" />
                  </a>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={img.url} alt="Preview awaiting model approval" className="aspect-[2/3] w-full object-cover" />
                )
              ) : (
                <div className="grid aspect-[2/3] place-items-center bg-neutral-100 p-6 text-center text-sm text-muted">
                  The model declined this image. Its credit has been refunded.
                </div>
              )}
              {img.access === "awaiting_model" && (
                <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-brand-700 shadow-sm">
                  Awaiting model · unlocks {img.unlockAt ? formatUnlock(img.unlockAt) : "soon"}
                </span>
              )}
            </div>
            <figcaption className="flex items-center justify-end gap-2 p-3 text-sm">
              {img.access === "declined" ? (
                <span className="text-muted">Declined by model</span>
              ) : img.decision === "approve" ? (
                <span className="font-medium text-emerald-700">Approved</span>
              ) : (
                <>
                  <form action={reviewImage.bind(null, img.generationId, "reject")}>
                    <button className="btn-secondary px-4 py-1.5">Redo</button>
                  </form>
                  <form action={reviewImage.bind(null, img.generationId, "approve")}>
                    <button className="btn-primary px-4 py-1.5">Approve</button>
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

function formatUnlock(d: Date) {
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
}
