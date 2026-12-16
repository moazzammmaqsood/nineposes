import { z } from "zod";
import { and, eq, gte, sql } from "drizzle-orm";
import { tasks } from "@trigger.dev/sdk";
import { db, t } from "@/lib/db";
import { errorResponse, HttpError, requireUser } from "@/lib/auth";
import type { processOrder } from "@/trigger/process-order";

const Body = z.object({
  garments: z
    .array(
      z.object({
        key: z.string().min(1),
        category: z.enum(["auto", "tops", "bottoms", "one-pieces"]).default("auto"),
        attributes: z.record(z.string(), z.unknown()).default({}),
      }),
    )
    .min(1)
    .max(50),
});

/** Records the uploaded garments, reserves credits, and starts the pipeline. */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/submit">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = Body.parse(await req.json());

    const [order] = await db()
      .select()
      .from(t.orders)
      .where(and(eq(t.orders.id, id), eq(t.orders.orgId, user.orgId)));
    if (!order) throw new HttpError(404, "Order not found");
    if (order.status !== "draft") throw new HttpError(409, "Order already submitted");

    const prefix = `orgs/${user.orgId}/orders/${order.id}/raw/`;
    if (body.garments.some((g) => !g.key.startsWith(prefix))) throw new HttpError(400, "Unknown upload");

    // 1 credit = 1 delivered image. Reserve atomically so two submits can't overspend.
    const needed = body.garments.length * order.modelShotIds.length * (order.highRes ? 2 : 1);
    const reserved = await db()
      .update(t.organizations)
      .set({ creditBalance: sql`${t.organizations.creditBalance} - ${needed}` })
      .where(and(eq(t.organizations.id, user.orgId), gte(t.organizations.creditBalance, needed)))
      .returning({ id: t.organizations.id });
    if (reserved.length === 0) throw new HttpError(402, `This order needs ${needed} credits`);

    await db().insert(t.creditLedger).values({ orgId: user.orgId, change: -needed, reason: `order ${order.id}` });
    await db()
      .insert(t.garments)
      .values(
        body.garments.map((g) => ({
          orderId: order.id,
          orgId: user.orgId,
          rawImageKey: g.key,
          category: g.category,
          attributes: g.attributes,
        })),
      );
    await db().update(t.orders).set({ status: "submitted", submittedAt: new Date() }).where(eq(t.orders.id, order.id));

    await tasks.trigger<typeof processOrder>("process-order", { orderId: order.id });
    return Response.json({ ok: true, creditsReserved: needed });
  } catch (err) {
    if (err instanceof z.ZodError) return Response.json({ error: "Invalid submission" }, { status: 400 });
    return errorResponse(err);
  }
}
