import { FACE_CHECK_ON } from "@/lib/site";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { errorResponse, HttpError } from "@/lib/auth";
import { POSES } from "@/lib/comfort";
import { providers, FACE_MATCH_THRESHOLD } from "@/lib/ai";
import { getObjectBytes } from "@/lib/storage/b2";
import { LICENCE_VERSION, requireMyModel } from "@/lib/models/current";

const Body = z.object({
  shots: z.array(z.object({ pose: z.enum(POSES.map((p) => p.key) as [string, ...string[]]), key: z.string() })).length(POSES.length),
  selfieKey: z.string(),
  signedName: z.string().trim().min(3).max(100),
  confirmAdult: z.literal(true),
  confirmIdentity: z.literal(true),
  confirmLicence: z.literal(true),
});

/**
 * Saves the nine poses, records consent, and verifies the selfie matches the photos.
 * A model goes live only if every check passes.
 */
export async function POST(req: Request) {
  try {
    const { user, model } = await requireMyModel();
    if (model.status === "withdrawn") throw new HttpError(409, "This profile was withdrawn");
    const body = Body.parse(await req.json());

    const prefix = `models/${model.id}/`;
    if (![body.selfieKey, ...body.shots.map((s) => s.key)].every((k) => k.startsWith(prefix))) {
      throw new HttpError(400, "Unknown upload");
    }
    if (new Set(body.shots.map((s) => s.pose)).size !== POSES.length) throw new HttpError(400, "Upload all nine poses");

    // Identity check: the live selfie must match the front and close-up photos.
    const selfie = await getObjectBytes(body.selfieKey);
    const toCheck = body.shots.filter((s) => s.pose === "front" || s.pose === "close_up");
    const scores = await Promise.all(
      toCheck.map(async (s) => (await providers.faceMatcher.compare({ referenceBytes: selfie, candidateBytes: await getObjectBytes(s.key) })).score),
    );
    const score = Math.min(...scores);
    // Without the real face check, nobody goes live: they wait until it is switched on.
    const verified = FACE_CHECK_ON && score >= FACE_MATCH_THRESHOLD;

    await db().update(t.modelShots).set({ active: false }).where(eq(t.modelShots.modelId, model.id));
    await db()
      .insert(t.modelShots)
      .values(body.shots.map((s) => ({ modelId: model.id, pose: s.pose as (typeof POSES)[number]["key"], imageKey: s.key })));
    await db().insert(t.consentRecords).values({
      modelId: model.id,
      licenceVersion: LICENCE_VERSION,
      signedName: body.signedName,
      ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    });
    await db()
      .update(t.models)
      .set({ selfieKey: body.selfieKey, verificationScore: score, status: verified ? "live" : "pending_verification" })
      .where(eq(t.models.id, model.id));
    if (user.role === "owner") await db().update(t.users).set({ role: "model" }).where(eq(t.users.id, user.id));

    return Response.json({ verified });
  } catch (err) {
    if (err instanceof z.ZodError) return Response.json({ error: "Please complete every step" }, { status: 400 });
    return errorResponse(err);
  }
}
