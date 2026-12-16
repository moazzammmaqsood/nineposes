"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { tasks } from "@trigger.dev/sdk";
import { db, t } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import type { processGarment } from "@/trigger/process-garment";

export async function reviewImage(generationId: string, decision: "approve" | "reject", reason?: string) {
  const admin = await requireAdmin();
  await db().insert(t.reviews).values({ generationId, reviewerId: admin.id, decision, reason: reason || null });

  if (decision === "reject") {
    // Re-run just this garment on this model shot.
    const [gen] = await db().select().from(t.generations).where(eq(t.generations.id, generationId));
    const [g] = gen ? await db().select().from(t.garments).where(eq(t.garments.id, gen.garmentId)) : [];
    if (gen?.modelShotId && g) {
      await db().update(t.generations).set({ isFinal: false }).where(eq(t.generations.id, gen.id));
      await tasks.trigger<typeof processGarment>("process-garment", {
        garmentId: g.id,
        modelShotId: gen.modelShotId,
        orderId: g.orderId,
      });
    }
  }
  revalidatePath("/review");
}

/** Marks the order delivered once every final image is approved. */
export async function deliverOrder(orderId: string) {
  await requireAdmin();
  const garments = await db().select({ id: t.garments.id }).from(t.garments).where(eq(t.garments.orderId, orderId));
  const finals = garments.length
    ? await db()
        .select({ id: t.generations.id })
        .from(t.generations)
        .where(and(inArray(t.generations.garmentId, garments.map((g) => g.id)), eq(t.generations.isFinal, true)))
    : [];
  const approved = finals.length
    ? await db()
        .select({ id: t.reviews.generationId })
        .from(t.reviews)
        .where(and(inArray(t.reviews.generationId, finals.map((f) => f.id)), eq(t.reviews.decision, "approve")))
    : [];
  if (finals.length === 0 || approved.length < finals.length) {
    throw new Error("Approve every image before delivering");
  }
  await db()
    .update(t.orders)
    .set({ status: "delivered", deliveredAt: new Date(), shareToken: crypto.randomUUID().replaceAll("-", "") })
    .where(and(eq(t.orders.id, orderId), isNull(t.orders.deliveredAt)));
  // TODO: send the delivery email once an email provider is chosen.
  revalidatePath("/review");
}
