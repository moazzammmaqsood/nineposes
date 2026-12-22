import { connection } from "next/server";
import { sql } from "drizzle-orm";
import { HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";
import { db } from "@/lib/db";

const TABLES = ["organizations", "users", "models", "model_shots", "orders", "garments", "generations"];

/** Names the part of the setup that is broken, without showing any secret. */
function reason(err: unknown) {
  const e = err as { code?: string; name?: string; message?: string };
  const msg = String(e?.message ?? err)
    .replace(/postgres(ql)?:\/\/\S+/gi, "[connection string]")
    .replace(/[A-Za-z0-9_\-]{24,}/g, "[hidden]");
  return `${e?.code ?? e?.name ?? "Error"}: ${msg}`.slice(0, 300);
}

export async function GET() {
  await connection();
  const env = (k: string) => Boolean(process.env[k]);
  const out: Record<string, unknown> = {
    accountsOpen: process.env.NEXT_PUBLIC_ACCOUNTS_OPEN === "true",
    descope: env("NEXT_PUBLIC_DESCOPE_PROJECT_ID") ? "set" : "missing NEXT_PUBLIC_DESCOPE_PROJECT_ID",
    trigger: env("TRIGGER_SECRET_KEY") ? "set" : "missing TRIGGER_SECRET_KEY",
    openrouter: env("OPENROUTER_API_KEY") ? "set" : "missing OPENROUTER_API_KEY",
    faceCheck: process.env.FACE_CHECK === "rekognition" ? "on" : "off",
  };

  if (!env("DATABASE_URL")) out.database = "missing DATABASE_URL";
  else {
    try {
      const rows = await db().execute<{ table_name: string }>(
        sql`select table_name from information_schema.tables where table_schema = 'public'`,
      );
      const have = new Set((rows.rows ?? rows).map((r: { table_name: string }) => r.table_name));
      const missing = TABLES.filter((t) => !have.has(t));
      out.database = missing.length ? `connected, but tables missing: ${missing.join(", ")}. Run the setup SQL.` : "ok";
    } catch (err) {
      out.database = `cannot connect: ${reason(err)}`;
    }
  }

  const b2 = ["B2_ENDPOINT", "B2_REGION", "B2_BUCKET", "B2_KEY_ID", "B2_APPLICATION_KEY"].filter((k) => !env(k));
  if (b2.length) out.storage = `missing ${b2.join(", ")}`;
  else {
    try {
      const s3 = new S3Client({
        endpoint: process.env.B2_ENDPOINT,
        region: process.env.B2_REGION,
        credentials: { accessKeyId: process.env.B2_KEY_ID!, secretAccessKey: process.env.B2_APPLICATION_KEY! },
      });
      await s3.send(new HeadBucketCommand({ Bucket: process.env.B2_BUCKET }));
      out.storage = "ok";
    } catch (err) {
      out.storage = `cannot reach bucket: ${reason(err)}`;
    }
  }

  return Response.json(out, { headers: { "cache-control": "no-store" } });
}
