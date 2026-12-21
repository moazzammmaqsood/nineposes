import "server-only";
import { eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { requireUser, HttpError } from "@/lib/auth";

export const LICENCE_VERSION = "draft-2026-12";

export async function getMyModel(userId: string) {
  const [model] = await db().select().from(t.models).where(eq(t.models.userId, userId));
  return model ?? null;
}

export async function requireMyModel() {
  const user = await requireUser();
  const model = await getMyModel(user.id);
  if (!model) throw new HttpError(404, "No model profile yet");
  return { user, model };
}
