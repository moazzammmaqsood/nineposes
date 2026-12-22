import { Suspense } from "react";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { orderImages } from "@/lib/gallery";
import { OpeningSoon } from "@/components/opening-soon";
import { ACCOUNTS_OPEN } from "@/lib/site";

async function SharePageContent(props: PageProps<"/share/[token]">) {
  const { token } = await props.params;
  if (!ACCOUNTS_OPEN) return <OpeningSoon />;
  const [order] = await db()
    .select()
    .from(t.orders)
    .where(and(eq(t.orders.shareToken, token), eq(t.orders.status, "delivered")));
  if (!order) notFound();
  const images = (await orderImages(order.id)).filter((i) => i.access === "unlocked" && i.url);
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="mb-8 text-3xl font-semibold tracking-tight">Photoshoot</h1>
      <div className="grid grid-cols-2 gap-5 md:grid-cols-3">
        {images.map((img) => (
          <a key={img.generationId} href={img.url!} target="_blank" rel="noreferrer" className="card block overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url!} alt="Product photo" className="aspect-[2/3] w-full object-cover" />
          </a>
        ))}
      </div>
    </main>
  );
}

export default function SharePage(props: PageProps<"/share/[token]">) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-5xl px-6 py-12 text-neutral-500">Loading…</main>}>
      <SharePageContent {...props} />
    </Suspense>
  );
}
