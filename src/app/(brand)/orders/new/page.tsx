import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { presignDownload } from "@/lib/storage/b2";
import { COVERAGE_LABELS, POSES } from "@/lib/comfort";
import { NewOrderForm, type ModelOption } from "./new-order-form";
import { NotReady } from "@/components/not-ready";
import { ORDERS_READY } from "@/lib/site";

async function NewOrderPageContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/orders/new");
  if (!ORDERS_READY) return <NotReady what="Photo orders" />;

  const rows = await db()
    .select({ shot: t.modelShots, model: t.models })
    .from(t.modelShots)
    .innerJoin(t.models, eq(t.modelShots.modelId, t.models.id))
    .where(and(eq(t.modelShots.active, true), eq(t.models.status, "live")));

  const byModel = new Map<string, ModelOption>();
  for (const { shot, model } of rows) {
    const entry =
      byModel.get(model.id) ??
      ({
        id: model.id,
        name: model.displayName,
        details: `${model.ageRange} · ${model.bodyType}`,
        comfort: COVERAGE_LABELS[model.maxCoverage].title,
        price: model.currentPrice,
        shots: [],
      } satisfies ModelOption);
    entry.shots.push({
      id: shot.id,
      pose: POSES.find((p) => p.key === shot.pose)?.label ?? shot.pose,
      order: POSES.findIndex((p) => p.key === shot.pose),
      imageUrl: await presignDownload(shot.imageKey),
    });
    byModel.set(model.id, entry);
  }
  const models = [...byModel.values()].map((m) => ({ ...m, shots: m.shots.sort((a, b) => a.order - b.order) }));

  return models.length === 0 ? (
    <p className="card px-6 py-10 text-center text-muted">No models are live yet. Check back soon.</p>
  ) : (
    <NewOrderForm models={models} />
  );
}

export default function NewOrderPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">New photoshoot</h1>
      <p className="mb-10 mt-2 max-w-2xl text-muted">
        Pick models and poses, then upload your garments. Every garment is shot on each pose you pick. Models only appear in
        clothing they&apos;ve agreed to wear; anything outside their limits is skipped and refunded.
      </p>
      <Suspense fallback={<p className="text-muted">Loading models…</p>}>
        <NewOrderPageContent />
      </Suspense>
    </main>
  );
}
