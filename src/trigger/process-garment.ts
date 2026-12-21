import { task, queue, logger } from "@trigger.dev/sdk";
import { and, eq, inArray } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { providers, FACE_MATCH_THRESHOLD, MAX_ATTEMPTS } from "@/lib/ai";
import { makeWatermarkedPreview, MODEL_REVIEW_HOURS } from "@/lib/preview";
import { isAllowed, stylingFor, type ComfortLimits, type GarmentKind } from "@/lib/comfort";
import { getObjectBytes, keys, presignDownload, putObject, saveResult } from "@/lib/storage/b2";

// Keeps provider concurrency and spend predictable.
const aiQueue = queue({ name: "ai-generation", concurrencyLimit: 6 });

/**
 * One garment on one model shot: try-on, optional scene edit, face check.
 * Retries up to MAX_ATTEMPTS (later ones in "max" quality), then flags it.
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
    const [model] = await db().select().from(t.models).where(eq(t.models.id, shot.modelId));
    if (!model) throw new Error("Model missing");

    // The model's comfort limits are checked again here, right before generating.
    const limits: ComfortLimits = { maxCoverage: model.maxCoverage, refusedKinds: model.refusedKinds as GarmentKind[] };
    const check =
      model.status !== "live"
        ? { ok: false, why: `Model is ${model.status}` }
        : isAllowed(limits, g.classification as Parameters<typeof isAllowed>[1]);
    if (!check.ok) {
      await db().insert(t.generations).values({
        garmentId,
        modelShotId,
        step: "tryon",
        provider: "comfort-check",
        status: "blocked",
        error: check.why,
      });
      logger.info("Blocked by model comfort limits", { garmentId, modelId: model.id, why: check.why });
      return { generationId: null, flagged: true };
    }

    // Earlier objections from the model for this garment and pose are fed back into the prompt.
    const pairGens = await db()
      .select({ id: t.generations.id })
      .from(t.generations)
      .where(and(eq(t.generations.garmentId, garmentId), eq(t.generations.modelShotId, modelShotId)));
    const objections = pairGens.length
      ? await db()
          .select({ reason: t.modelReports.reason })
          .from(t.modelReports)
          .where(inArray(t.modelReports.generationId, pairGens.map((x) => x.id)))
      : [];
    const feedback = objections.length
      ? ` The model objected to earlier versions of this image. Fix these points: ${objections.map((o) => `"${o.reason}"`).join("; ")}.`
      : "";

    const garmentUrl = await presignDownload(g.cleanImageKey ?? g.rawImageKey);
    const shotUrl = await presignDownload(shot.imageKey);
    const faceRef = model.selfieKey ? await getObjectBytes(model.selfieKey) : null;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const quality = attempt >= 2 ? "max" : "standard";
      const [gen] = await db()
        .insert(t.generations)
        .values({ garmentId, modelShotId, step: "tryon", provider: providers.tryOn.name, attempt })
        .returning();

      try {
        // Try-on onto the saved model shot, which carries the fixed model's identity.
        const tryOn = await providers.tryOn.tryOn({
          garmentUrl,
          modelShotUrl: shotUrl,
          category: g.category,
          quality,
          seed: 42 + attempt,
          styling: stylingFor(limits) + feedback,
        });
        let outputKey = await saveResult(tryOn, keys.output(g.orgId, garmentId, gen.id));
        let cost = tryOn.costUsd;

        if (order.scenePrompt) {
          const scene = await providers.sceneEditor.editScene({
            imageUrl: await presignDownload(outputKey),
            referenceUrls: model.selfieKey ? [await presignDownload(model.selfieKey)] : [],
            prompt: order.scenePrompt + stylingFor(limits),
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

        // Brands only see a watermarked preview until the model approves or the review window ends.
        let previewKey: string | null = null;
        if (passed) {
          previewKey = await putObject(
            keys.preview(g.orgId, garmentId, gen.id),
            await makeWatermarkedPreview(await getObjectBytes(outputKey)),
            "image/jpeg",
          );
        }
        await db()
          .update(t.generations)
          .set({
            ...(passed
              ? {
                  previewKey,
                  modelDecision: "pending" as const,
                  unlockAt: new Date(Date.now() + MODEL_REVIEW_HOURS * 3600_000),
                }
              : {}),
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
          // TODO: notify the model by email that a new image is waiting for their review.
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
