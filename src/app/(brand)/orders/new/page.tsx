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
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="mb-2 text-2xl font-semibold">New photoshoot</h1>
      <p className="mb-8 text-neutral-600">
        Lay each garment flat in daylight with the whole item in frame. Every garment is shot on each model you pick.
      </p>
      {shots.length === 0 ? (
        <p className="text-amber-700">No models are available yet. Ask an admin to approve the roster.</p>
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
