import { task, logger } from "@trigger.dev/sdk";
import { eq, sql } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { providers } from "@/lib/ai";
import { classifyGarment } from "@/lib/ai/classify";
import { keys, presignDownload, saveResult } from "@/lib/storage/b2";
import { processGarment } from "./process-garment";

/**
 * Runs one submitted order: checks what each garment is (so model comfort limits
 * can be respected), optionally cleans it, then fans out a process-garment job per
 * garment and chosen model shot, and waits for all of them.
 */
export const processOrder = task({
  id: "process-order",
  run: async ({ orderId }: { orderId: string }) => {
    const [order] = await db().select().from(t.orders).where(eq(t.orders.id, orderId));
    if (!order) throw new Error(`Order ${orderId} not found`);
    await db().update(t.orders).set({ status: "processing" }).where(eq(t.orders.id, orderId));

    const garments = await db().select().from(t.garments).where(eq(t.garments.orderId, orderId));

    // 1. Classify every garment's coverage and type once.
    for (const g of garments) {
      if (g.classification) continue;
      const classification = await classifyGarment(await presignDownload(g.rawImageKey));
      await db().update(t.garments).set({ classification }).where(eq(t.garments.id, g.id));
      logger.info("Garment classified", { garmentId: g.id, ...classification });
    }

    // 2. Optional background cleanup (only if a cleanup provider is configured).
    const cleaner = providers.cleaner;
    for (const g of cleaner ? garments : []) {
      if (g.cleanImageKey) continue;
      const [gen] = await db()
        .insert(t.generations)
        .values({ garmentId: g.id, step: "cleanup", provider: cleaner!.name })
        .returning();
      try {
        const result = await cleaner!.removeBackground({ imageUrl: await presignDownload(g.rawImageKey) });
        const cleanKey = await saveResult(result, keys.clean(g.orgId, g.id));
        await db().update(t.garments).set({ cleanImageKey: cleanKey }).where(eq(t.garments.id, g.id));
        await db()
          .update(t.generations)
          .set({ status: "succeeded", outputKey: cleanKey, costUsd: result.costUsd.toFixed(4), providerJobId: result.providerJobId })
          .where(eq(t.generations.id, gen.id));
      } catch (err) {
        logger.warn("Cleanup failed, using raw photo", { garmentId: g.id, err: String(err) });
        await db().update(t.generations).set({ status: "failed", error: String(err) }).where(eq(t.generations.id, gen.id));
      }
    }

    // 3. One job per garment x model shot.
    const items = garments.flatMap((g) =>
      order.modelShotIds.map((modelShotId) => ({ payload: { garmentId: g.id, modelShotId, orderId } })),
    );
    const results = await processGarment.batchTriggerAndWait(items);
    const flagged = results.runs.filter((r) => !r.ok || r.output?.flagged).length;

    // Images that failed every retry, or that a model's limits don't allow, are refunded.
    if (flagged > 0) {
      const refund = flagged * (order.highRes ? 2 : 1);
      await db()
        .update(t.organizations)
        .set({ creditBalance: sql`${t.organizations.creditBalance} + ${refund}` })
        .where(eq(t.organizations.id, order.orgId));
      await db()
        .insert(t.creditLedger)
        .values({ orgId: order.orgId, change: refund, reason: `refund: ${flagged} images not generated, order ${order.id}` });
    }

    // No staff review: results go straight to the customer, who can approve or redo each image.
    await db()
      .update(t.orders)
      .set({
        status: flagged === items.length ? "needs_attention" : "delivered",
        deliveredAt: new Date(),
        shareToken: order.shareToken ?? crypto.randomUUID().replaceAll("-", ""),
      })
      .where(eq(t.orders.id, orderId));
    // TODO: send the "your photos are ready" email once an email provider is chosen.
    return { images: items.length, flagged };
  },
});
