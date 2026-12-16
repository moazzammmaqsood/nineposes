"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { tasks } from "@trigger.dev/sdk";
import { db, t } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import type { processGarment } from "@/trigger/process-garment";

/** Free redos per garment and model shot before the customer has to start a new order. */
const MAX_FREE_REDOS = 2;

export async function reviewImage(generationId: string, decision: "approve" | "reject") {
  const user = await requireUser();
  const [row] = await db()
    .select({ gen: t.generations, garment: t.garments })
    .from(t.generations)
    .innerJoin(t.garments, eq(t.generations.garmentId, t.garments.id))
    .where(and(eq(t.generations.id, generationId), eq(t.garments.orgId, user.orgId)));
  if (!row || !row.gen.isFinal || !row.gen.modelShotId) throw new Error("Image not found");
  const { gen, garment } = row;

  if (decision === "reject") {
    const redos = await redosUsed(garment.id, gen.modelShotId!);
    if (redos >= MAX_FREE_REDOS) throw new Error("No free redos left for this image");
  }

  await db().insert(t.reviews).values({ generationId, reviewerId: user.id, decision });

  if (decision === "reject") {
    await db().update(t.generations).set({ isFinal: false }).where(eq(t.generations.id, gen.id));
    await tasks.trigger<typeof processGarment>("process-garment", {
      garmentId: garment.id,
      modelShotId: gen.modelShotId!,
      orderId: garment.orderId,
    });
  }
  revalidatePath(`/orders/${garment.orderId}`);
}

async function redosUsed(garmentId: string, modelShotId: string) {
  const gens = await db()
    .select({ id: t.generations.id })
    .from(t.generations)
    .where(and(eq(t.generations.garmentId, garmentId), eq(t.generations.modelShotId, modelShotId)));
  if (gens.length === 0) return 0;
  const rejected = await db()
    .select({ id: t.reviews.id })
    .from(t.reviews)
    .where(and(inArray(t.reviews.generationId, gens.map((g) => g.id)), eq(t.reviews.decision, "reject")));
  return rejected.length;
}
