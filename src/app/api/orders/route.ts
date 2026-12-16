import { z } from "zod";
import { db, t } from "@/lib/db";
import { errorResponse, requireUser } from "@/lib/auth";

const Body = z.object({
  modelShotIds: z.array(z.uuid()).min(1).max(8),
  scenePrompt: z.string().trim().max(500).optional(),
  highRes: z.boolean().default(false),
});

/** Creates a draft order. Photos are uploaded next, then the order is submitted. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = Body.parse(await req.json());
    const [order] = await db()
      .insert(t.orders)
      .values({
        orgId: user.orgId,
        createdBy: user.id,
        modelShotIds: body.modelShotIds,
        scenePrompt: body.scenePrompt || null,
        highRes: body.highRes,
      })
      .returning();
    return Response.json({ order });
  } catch (err) {
    if (err instanceof z.ZodError) return Response.json({ error: "Invalid order" }, { status: 400 });
    return errorResponse(err);
  }
}
