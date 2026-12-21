import { z } from "zod";
import { errorResponse } from "@/lib/auth";
import { POSES } from "@/lib/comfort";
import { requireMyModel } from "@/lib/models/current";
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES, keys, presignUpload } from "@/lib/storage/b2";

const SLOTS = [...POSES.map((p) => p.key), "selfie"] as const;

const Body = z.object({
  files: z
    .array(
      z.object({
        slot: z.enum(SLOTS),
        contentType: z.enum(ALLOWED_UPLOAD_TYPES),
        size: z.number().int().positive().max(MAX_UPLOAD_BYTES),
      }),
    )
    .min(1)
    .max(SLOTS.length),
});

/** One-time upload links for a model's nine poses and verification selfie. */
export async function POST(req: Request) {
  try {
    const { model } = await requireMyModel();
    const body = Body.parse(await req.json());
    const uploads = await Promise.all(
      body.files.map(async (f) => {
        const key = keys.model(model.id, `${f.slot}-${crypto.randomUUID()}.${f.contentType.split("/")[1]}`);
        return { slot: f.slot, key, url: await presignUpload(key, f.contentType) };
      }),
    );
    return Response.json({ uploads });
  } catch (err) {
    if (err instanceof z.ZodError) return Response.json({ error: "Invalid upload request" }, { status: 400 });
    return errorResponse(err);
  }
}
