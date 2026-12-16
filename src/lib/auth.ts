import "server-only";
import { session } from "@descope/nextjs-sdk/server";
import { eq } from "drizzle-orm";
import { db, t } from "@/lib/db";

export type CurrentUser = typeof t.users.$inferSelect;

/**
 * Returns the logged-in user, creating their brand account on first login.
 * Admins are listed by Descope user id in ADMIN_DESCOPE_USER_IDS (comma separated).
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const s = await session();
  const descopeUserId = s?.token?.sub;
  if (!descopeUserId) return null;

  const [existing] = await db().select().from(t.users).where(eq(t.users.descopeUserId, descopeUserId));
  if (existing) return existing;

  const email = typeof s.token.email === "string" ? s.token.email : null;
  const isAdmin = (process.env.ADMIN_DESCOPE_USER_IDS ?? "").split(",").map((x) => x.trim()).includes(descopeUserId);
  const [org] = await db()
    .insert(t.organizations)
    .values({ name: email ? `${email.split("@")[1]} brand` : "My brand" })
    .returning();
  const [user] = await db()
    .insert(t.users)
    .values({ orgId: org.id, descopeUserId, email, role: isAdmin ? "admin" : "owner" })
    .onConflictDoNothing({ target: t.users.descopeUserId })
    .returning();
  // A parallel request may have created the user first.
  return user ?? (await db().select().from(t.users).where(eq(t.users.descopeUserId, descopeUserId)))[0];
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Not signed in");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") throw new HttpError(403, "Admins only");
  return user;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function errorResponse(err: unknown) {
  if (err instanceof HttpError) return Response.json({ error: err.message }, { status: err.status });
  console.error(err);
  return Response.json({ error: "Something went wrong" }, { status: 500 });
}
