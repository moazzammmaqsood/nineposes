import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { presignDownload } from "@/lib/storage/b2";
import { accessFor, type ImageAccess } from "@/lib/preview";

export type GalleryImage = {
  generationId: string;
  garmentId: string;
  modelShotId: string | null;
  faceScore: number | null;
  decision: "approve" | "reject" | null;
  access: ImageAccess;
  unlockAt: Date | null;
  /** Full image when unlocked; watermarked preview otherwise; null when the model declined. */
  url: string | null;
};

/** Current image per garment and model shot for an order (images the brand redid are hidden). */
export async function orderImages(orderId: string): Promise<GalleryImage[]> {
  const garments = await db().select().from(t.garments).where(eq(t.garments.orderId, orderId));
  if (garments.length === 0) return [];
  const gens = await db()
    .select()
    .from(t.generations)
    .where(and(inArray(t.generations.garmentId, garments.map((g) => g.id)), eq(t.generations.isFinal, true)));

  const reviews = gens.length
    ? await db().select().from(t.reviews).where(inArray(t.reviews.generationId, gens.map((g) => g.id)))
    : [];
  const decision = new Map(reviews.map((r) => [r.generationId, r.decision]));

  return Promise.all(
    gens
      .filter((g) => g.outputKey && decision.get(g.id) !== "reject")
      .map(async (g) => {
        const access = accessFor(g);
        const key = access === "unlocked" ? g.outputKey! : access === "awaiting_model" ? g.previewKey : null;
        return {
          generationId: g.id,
          garmentId: g.garmentId,
          modelShotId: g.modelShotId,
          faceScore: g.faceScore,
          decision: decision.get(g.id) ?? null,
          access,
          unlockAt: g.unlockAt,
          url: key ? await presignDownload(key) : null,
        };
      }),
  );
}
