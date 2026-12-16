import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { errorResponse, HttpError, requireUser } from "@/lib/auth";
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES, keys, presignUpload } from "@/lib/storage/b2";

const Body = z.object({
  orderId: z.uuid(),
  files: z
    .array(z.object({ contentType: z.enum(ALLOWED_UPLOAD_TYPES), size: z.number().int().positive().max(MAX_UPLOAD_BYTES) }))
    .min(1)
    .max(50),
});

/** Returns one-time upload links so the browser sends photos straight to Backblaze. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = Body.parse(await req.json());
    const [order] = await db()
      .select()
      .from(t.orders)
      .where(and(eq(t.orders.id, body.orderId), eq(t.orders.orgId, user.orgId)));
    if (!order) throw new HttpError(404, "Order not found");
    if (order.status !== "draft") throw new HttpError(409, "Order already submitted");

    const uploads = await Promise.all(
      body.files.map(async (f) => {
        const ext = f.contentType.split("/")[1];
        const key = keys.raw(user.orgId, order.id, `${crypto.randomUUID()}.${ext}`);
        return { key, url: await presignUpload(key, f.contentType) };
      }),
    );
    return Response.json({ uploads });
  } catch (err) {
    if (err instanceof z.ZodError) return Response.json({ error: "Invalid upload request" }, { status: 400 });
    return errorResponse(err);
  }
}
