import { task, queue, logger } from "@trigger.dev/sdk";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { providers, FACE_MATCH_THRESHOLD, MAX_ATTEMPTS } from "@/lib/ai";
import { copyUrlToStorage, getObjectBytes, keys, presignDownload, putObject } from "@/lib/storage/b2";

// FASHN starts accounts at 6 concurrent jobs.
const aiQueue = queue({ name: "ai-generation", concurrencyLimit: 6 });

/**
 * One garment on one model shot: try-on, optional scene edit, face check.
 * Retries up to MAX_ATTEMPTS (the last ones with Try-On Max), then flags it.
 */
export const processGarment = task({
  id: "process-garment",
  queue: aiQueue,
  retry: { maxAttempts: 1 }, // attempts are handled below so each one is logged with its cost
  run: async ({ garmentId, modelShotId, orderId }: { garmentId: string; modelShotId: string; orderId: string }) => {
    const [g] = await db().select().from(t.garments).where(eq(t.garments.id, garmentId));
    const [shot] = await db().select().from(t.modelShots).where(eq(t.modelShots.id, modelShotId));
    const [order] = await db().select().from(t.orders).where(eq(t.orders.id, orderId));
    if (!g || !shot || !order) throw new Error("Garment, model shot or order missing");
    const [model] = await db().select().from(t.rosterModels).where(eq(t.rosterModels.id, shot.rosterModelId));

    const garmentUrl = await presignDownload(g.cleanImageKey ?? g.rawImageKey);
    const shotUrl = await presignDownload(shot.imageKey);
    const faceRef = model?.faceRefKey ? await getObjectBytes(model.faceRefKey) : null;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const quality = attempt >= 2 ? "max" : "standard";
      const [gen] = await db()
        .insert(t.generations)
        .values({ garmentId, modelShotId, step: "tryon", provider: providers.tryOn.name, attempt })
        .returning();

      try {
        // Try-on onto the saved model shot: the face is never regenerated.
        const tryOn = await providers.tryOn.tryOn({
          garmentUrl,
          modelShotUrl: shotUrl,
          category: g.category,
          quality,
          seed: 42 + attempt,
        });
        let outputKey = await copyUrlToStorage(tryOn.outputUrl, keys.output(g.orgId, garmentId, gen.id));
        let cost = tryOn.costUsd;

        if (order.scenePrompt) {
          const scene = await providers.sceneEditor.editScene({
            imageUrl: await presignDownload(outputKey),
            referenceUrls: model?.faceRefKey ? [await presignDownload(model.faceRefKey)] : [],
            prompt: order.scenePrompt,
          });
          outputKey = await putObject(keys.output(g.orgId, garmentId, `${gen.id}-scene`), scene.bytes, scene.mimeType);
          cost += scene.costUsd;
        }

        let faceScore: number | null = null;
        if (faceRef) {
          const match = await providers.faceMatcher.compare({
            referenceBytes: faceRef,
            candidateBytes: await getObjectBytes(outputKey),
          });
          faceScore = match.score;
          cost += match.costUsd;
        }

        const passed = faceScore === null || faceScore >= FACE_MATCH_THRESHOLD;
        await db()
          .update(t.generations)
          .set({
            status: passed ? "succeeded" : "rejected",
            outputKey,
            costUsd: cost.toFixed(4),
            providerJobId: tryOn.providerJobId,
            faceScore,
            error: passed ? null : `Face score ${faceScore?.toFixed(1)} under ${FACE_MATCH_THRESHOLD}`,
          })
          .where(eq(t.generations.id, gen.id));

        if (passed) {
          await markFinal(garmentId, modelShotId, gen.id);
          return { generationId: gen.id, flagged: false };
        }
      } catch (err) {
        logger.warn("Try-on attempt failed", { garmentId, modelShotId, attempt, err: String(err) });
        await db().update(t.generations).set({ status: "failed", error: String(err) }).where(eq(t.generations.id, gen.id));
      }
    }
    return { generationId: null, flagged: true };
  },
});

async function markFinal(garmentId: string, modelShotId: string, generationId: string) {
  await db()
    .update(t.generations)
    .set({ isFinal: false })
    .where(and(eq(t.generations.garmentId, garmentId), eq(t.generations.modelShotId, modelShotId)));
  await db().update(t.generations).set({ isFinal: true }).where(eq(t.generations.id, generationId));
}
