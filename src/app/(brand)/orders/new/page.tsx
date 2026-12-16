import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { presignDownload } from "@/lib/storage/b2";
import { NewOrderForm, type ShotOption } from "./new-order-form";

async function NewOrderPageContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/orders/new");

  const rows = await db()
    .select({ shot: t.modelShots, model: t.rosterModels })
    .from(t.modelShots)
    .innerJoin(t.rosterModels, eq(t.modelShots.rosterModelId, t.rosterModels.id))
    .where(and(eq(t.modelShots.active, true), eq(t.rosterModels.status, "approved")));

  const shots: ShotOption[] = await Promise.all(
    rows.map(async ({ shot, model }) => ({
      id: shot.id,
      label: `${model.name}, ${shot.pose.replace("_", " ")}`,
      imageUrl: await presignDownload(shot.imageKey),
    })),
  );

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">New photoshoot</h1>
      <p className="mb-10 mt-2 max-w-2xl text-muted">
        Lay each garment flat in daylight with the whole item in frame. Every garment is shot on each model you pick.
      </p>
      {shots.length === 0 ? (
        <p className="card px-6 py-10 text-center text-muted">No models are available yet. Approve at least one model in the roster first.</p>
      ) : (
        <NewOrderForm shots={shots} />
      )}
    </main>
  );
}

export default function NewOrderPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-5xl px-6 py-12 text-neutral-500">Loading…</main>}>
      <NewOrderPageContent />
    </Suspense>
  );
}
