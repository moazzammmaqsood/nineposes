/**
 * One-time creation of a fixed AI model and its base shots.
 *   npx tsx --env-file=.env.local scripts/build-roster.ts "Lena" female "25-30" slim "Scandinavian woman, shoulder-length blonde hair, natural makeup"
 * Creates the model as a draft. Look at the images, then approve it:
 *   UPDATE roster_models SET status = 'approved' WHERE name = 'Lena';
 */
import { db, t } from "../src/lib/db";
import { generateImage } from "../src/lib/ai/gemini";
import { keys, putObject } from "../src/lib/storage/b2";

const POSES = [
  { pose: "front", text: "standing facing the camera, arms relaxed, full body head to feet" },
  { pose: "side", text: "standing in three-quarter view, full body head to feet" },
  { pose: "back", text: "standing with back to the camera, head turned slightly, full body" },
] as const;

async function main() {
  const [name, gender, ageRange, bodyType, description] = process.argv.slice(2);
  if (!name || !gender || !ageRange || !bodyType || !description) {
    throw new Error('Usage: build-roster.ts <name> <gender> <age range> <body type> "<description>"');
  }

  const [model] = await db()
    .insert(t.rosterModels)
    .values({ name, gender, ageRange, bodyType, description })
    .returning();

  const look =
    `Professional fashion e-commerce photo of a ${ageRange} year old ${gender} model, ${bodyType} build, ${description}. ` +
    "Wearing a plain fitted white t-shirt and plain light-grey trousers, white sneakers. Seamless light-grey studio backdrop, soft even lighting, sharp focus, photorealistic.";

  // Face close-up first: it becomes the identity reference for every other image.
  const face = await generateImage([{ text: `${look} Head-and-shoulders portrait, looking at the camera, neutral expression.` }]);
  const faceKey = await putObject(keys.roster(model.id, "face.png"), face.bytes, face.mimeType);
  const faceInline = { inlineData: { mimeType: face.mimeType, data: Buffer.from(face.bytes).toString("base64") } };

  for (const p of POSES) {
    const img = await generateImage([
      faceInline,
      { text: `${look} Same person as the reference image, identical face and hair. Pose: ${p.text}.` },
    ]);
    const key = await putObject(keys.roster(model.id, `${p.pose}.png`), img.bytes, img.mimeType);
    await db().insert(t.modelShots).values({ rosterModelId: model.id, pose: p.pose, imageKey: key });
  }

  await db().insert(t.modelShots).values({ rosterModelId: model.id, pose: "close_up", imageKey: faceKey });
  const { eq } = await import("drizzle-orm");
  await db().update(t.rosterModels).set({ faceRefKey: faceKey }).where(eq(t.rosterModels.id, model.id));
  console.log(`Created draft model ${name} (${model.id}) with ${POSES.length + 1} shots.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
