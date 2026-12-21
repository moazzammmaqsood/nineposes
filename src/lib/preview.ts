import sharp from "sharp";

/** Hours a model has to object before brands can use an image. */
export const MODEL_REVIEW_HOURS = 24;

/** A small, watermarked JPEG brands can look at while the model's review window is open. */
export async function makeWatermarkedPreview(original: Uint8Array): Promise<Uint8Array> {
  const { data: resized, info } = await sharp(original)
    .resize({ width: 640, height: 960, fit: "inside", withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const rows = Array.from({ length: 6 }, (_, i) => {
    const y = Math.round(((i + 0.5) * height) / 6);
    return `<text x="${width / 2}" y="${y}" text-anchor="middle" transform="rotate(-30 ${width / 2} ${y})">NINEPOSES PREVIEW · AWAITING MODEL APPROVAL</text>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><g font-family="sans-serif" font-size="${Math.round(width / 26)}" font-weight="700" fill="#ffffff" fill-opacity="0.55" stroke="#e11d7a" stroke-opacity="0.35" stroke-width="1">${rows}</g></svg>`;
  const out = await sharp(resized)
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .jpeg({ quality: 70 })
    .toBuffer();
  return new Uint8Array(out);
}

export type ImageAccess = "unlocked" | "awaiting_model" | "declined";

export function accessFor(gen: { modelDecision: string | null; unlockAt: Date | null }, now = new Date()): ImageAccess {
  if (gen.modelDecision === "objected") return "declined";
  if (gen.modelDecision === "approved") return "unlocked";
  if (gen.unlockAt && gen.unlockAt <= now) return "unlocked";
  if (!gen.modelDecision) return "unlocked"; // images made before model review existed
  return "awaiting_model";
}
