import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { errorResponse, requireUser } from "@/lib/auth";
import { COVERAGE_LEVELS, GARMENT_KINDS } from "@/lib/comfort";
import { getMyModel } from "@/lib/models/current";

const Body = z.object({
  displayName: z.string().trim().min(2).max(60),
  gender: z.string().trim().min(1).max(40),
  ageRange: z.string().trim().min(1).max(20),
  bodyType: z.string().trim().min(1).max(40),
  bio: z.string().trim().max(500).default(""),
  maxCoverage: z.enum(COVERAGE_LEVELS),
  refusedKinds: z.array(z.enum(GARMENT_KINDS)).default([]),
});

/** Creates or updates the signed-in person's model profile and comfort limits. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = Body.parse(await req.json());
    const existing = await getMyModel(user.id);
    const [model] = existing
      ? await db().update(t.models).set(body).where(eq(t.models.id, existing.id)).returning()
      : await db().insert(t.models).values({ ...body, userId: user.id }).returning();
    return Response.json({ model: { id: model.id, status: model.status } });
  } catch (err) {
    if (err instanceof z.ZodError) return Response.json({ error: "Please check your profile details" }, { status: 400 });
    return errorResponse(err);
  }
}
