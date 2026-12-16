import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { presignDownload } from "@/lib/storage/b2";

/** Final image per garment and model shot for an order, with display links. */
export async function orderImages(orderId: string, opts: { approvedOnly?: boolean } = {}) {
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

  const rows = gens
    .filter((g) => g.outputKey && (!opts.approvedOnly || decision.get(g.id) === "approve"))
    .map(async (g) => ({
      generationId: g.id,
      garmentId: g.garmentId,
      faceScore: g.faceScore,
      decision: decision.get(g.id) ?? null,
      url: await presignDownload(g.outputKey!),
    }));
  return Promise.all(rows);
}
