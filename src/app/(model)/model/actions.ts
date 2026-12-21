"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { tasks } from "@trigger.dev/sdk";
import { db, t } from "@/lib/db";
import { requireMyModel } from "@/lib/models/current";
import { COVERAGE_LEVELS, GARMENT_KINDS, type Coverage, type GarmentKind } from "@/lib/comfort";
import { deleteObject } from "@/lib/storage/b2";
import type { processGarment } from "@/trigger/process-garment";

/** Times a model can send the same garment and pose back before it stops and the brand is refunded. */
const MAX_MODEL_OBJECTIONS = 3;

/** Loads a generation only if it was made from one of this model's photos. */
async function myGeneration(generationId: string, modelId: string) {
  const [row] = await db()
    .select({ gen: t.generations, garment: t.garments, order: t.orders })
    .from(t.generations)
    .innerJoin(t.modelShots, eq(t.generations.modelShotId, t.modelShots.id))
    .innerJoin(t.garments, eq(t.generations.garmentId, t.garments.id))
    .innerJoin(t.orders, eq(t.garments.orderId, t.orders.id))
    .where(and(eq(t.generations.id, generationId), eq(t.modelShots.modelId, modelId)));
  if (!row) throw new Error("Image not found");
  return row;
}

export async function approveImage(generationId: string) {
  const { model } = await requireMyModel();
  const { gen } = await myGeneration(generationId, model.id);
  if (gen.modelDecision !== "pending") return;
  await db().update(t.generations).set({ modelDecision: "approved", modelDecisionAt: new Date() }).where(eq(t.generations.id, gen.id));
  revalidatePath("/model");
}

/** The model says what's wrong; the image is withdrawn and remade with that feedback. */
export async function objectToImage(generationId: string, formData: FormData) {
  const { model } = await requireMyModel();
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 500);
  if (reason.length < 3) throw new Error("Please say what the issue is");
  const { gen, garment, order } = await myGeneration(generationId, model.id);
  if (gen.modelDecision !== "pending") return;

  await db()
    .update(t.generations)
    .set({ modelDecision: "objected", modelDecisionAt: new Date(), isFinal: false })
    .where(eq(t.generations.id, gen.id));
  await db().insert(t.modelReports).values({ modelId: model.id, generationId: gen.id, reason });

  const pairGens = await db()
    .select({ id: t.generations.id })
    .from(t.generations)
    .where(and(eq(t.generations.garmentId, garment.id), eq(t.generations.modelShotId, gen.modelShotId!)));
  const [{ count }] = await db()
    .select({ count: sql<number>`count(*)::int` })
    .from(t.modelReports)
    .where(inArray(t.modelReports.generationId, pairGens.map((p) => p.id)));

  if (count < MAX_MODEL_OBJECTIONS) {
    await tasks.trigger<typeof processGarment>("process-garment", {
      garmentId: garment.id,
      modelShotId: gen.modelShotId!,
      orderId: order.id,
    });
  } else {
    // Too many tries: stop and refund the brand for this image.
    const refund = order.highRes ? 2 : 1;
    await db()
      .update(t.organizations)
      .set({ creditBalance: sql`${t.organizations.creditBalance} + ${refund}` })
      .where(eq(t.organizations.id, order.orgId));
    await db().insert(t.creditLedger).values({
      orgId: order.orgId,
      change: refund,
      reason: `refund: model declined image after ${count} tries, order ${order.id}`,
      generationId: gen.id,
    });
  }
  revalidatePath("/model");
}

export async function updateComfort(formData: FormData) {
  const { model } = await requireMyModel();
  const maxCoverage = String(formData.get("maxCoverage")) as Coverage;
  const refusedKinds = formData.getAll("refusedKinds").map(String) as GarmentKind[];
  if (!COVERAGE_LEVELS.includes(maxCoverage) || !refusedKinds.every((k) => GARMENT_KINDS.includes(k))) {
    throw new Error("Invalid settings");
  }
  await db().update(t.models).set({ maxCoverage, refusedKinds }).where(eq(t.models.id, model.id));
  revalidatePath("/model");
}

export async function setPaused(paused: boolean) {
  const { model } = await requireMyModel();
  if (model.status !== "live" && model.status !== "paused") return;
  await db().update(t.models).set({ status: paused ? "paused" : "live" }).where(eq(t.models.id, model.id));
  revalidatePath("/model");
}

/** Leaving: no new images, consent withdrawn, photos deleted. Delivered images keep their licence. */
export async function withdraw() {
  const { model } = await requireMyModel();
  const shots = await db().select().from(t.modelShots).where(eq(t.modelShots.modelId, model.id));
  await db().update(t.models).set({ status: "withdrawn" }).where(eq(t.models.id, model.id));
  await db().update(t.modelShots).set({ active: false }).where(eq(t.modelShots.modelId, model.id));
  await db()
    .update(t.consentRecords)
    .set({ withdrawnAt: new Date() })
    .where(and(eq(t.consentRecords.modelId, model.id), isNull(t.consentRecords.withdrawnAt)));
  await Promise.allSettled([...shots.map((s) => deleteObject(s.imageKey)), ...(model.selfieKey ? [deleteObject(model.selfieKey)] : [])]);
  revalidatePath("/model");
}
