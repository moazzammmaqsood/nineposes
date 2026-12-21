import type { ImageEditProvider, TryOnProvider } from "./types";

/**
 * Image generation through OpenRouter's Images API (POST /api/v1/images).
 * Default model is Nano Banana Pro (Gemini 3 Pro Image). Change OPENROUTER_IMAGE_MODEL
 * to try another image model without touching code.
 * Docs: https://openrouter.ai/docs/guides/overview/multimodal/image-generation
 */
const ENDPOINT = "https://openrouter.ai/api/v1/images";
const MODEL = process.env.OPENROUTER_IMAGE_MODEL ?? "google/gemini-3-pro-image";
/** Used only when OpenRouter doesn't report a cost. */
const FALLBACK_COST_USD = 0.134;

type ImageRef = { type: "image_url"; image_url: { url: string } };
type ImagesResponse = {
  data?: Array<{ b64_json?: string; url?: string; media_type?: string }>;
  usage?: { cost?: number };
  error?: { message?: string };
};

export async function generateImage(input: {
  prompt: string;
  /** HTTP(S) URLs or data: URLs of reference images. */
  references?: string[];
  aspectRatio?: string;
  resolution?: "1K" | "2K" | "4K";
}): Promise<{ bytes: Uint8Array; mimeType: string; costUsd: number }> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set");

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "X-Title": "NinePoses",
    },
    body: JSON.stringify({
      model: MODEL,
      prompt: input.prompt,
      n: 1,
      aspect_ratio: input.aspectRatio ?? "2:3",
      resolution: input.resolution ?? "2K",
      response_format: "b64_json",
      ...(input.references?.length
        ? { input_references: input.references.map((url): ImageRef => ({ type: "image_url", image_url: { url } })) }
        : {}),
    }),
  });
  const body = (await res.json().catch(() => ({}))) as ImagesResponse;
  if (!res.ok) throw new Error(`OpenRouter image request failed (${res.status}): ${body.error?.message ?? "no detail"}`);

  const image = body.data?.[0];
  let bytes: Uint8Array;
  if (image?.b64_json) {
    bytes = new Uint8Array(Buffer.from(image.b64_json, "base64"));
  } else if (image?.url) {
    const dl = await fetch(image.url);
    if (!dl.ok) throw new Error(`Could not download generated image (${dl.status})`);
    bytes = new Uint8Array(await dl.arrayBuffer());
  } else {
    throw new Error("OpenRouter returned no image");
  }
  return { bytes, mimeType: image.media_type ?? "image/png", costUsd: body.usage?.cost ?? FALLBACK_COST_USD };
}

export function toDataUrl(bytes: Uint8Array, mimeType: string) {
  return `data:${mimeType};base64,${Buffer.from(bytes).toString("base64")}`;
}

export const openRouterEditor: ImageEditProvider = {
  name: `openrouter:${MODEL}`,
  editScene: ({ imageUrl, referenceUrls, prompt }) =>
    generateImage({
      prompt:
        `${prompt}\n\nKeep the person's face, hair, body and the garment exactly as in the first image. ` +
        "Do not change the garment's colour, print, logo or fit. Photorealistic fashion e-commerce photo.",
      references: [imageUrl, ...referenceUrls],
    }),
};

const CATEGORY_WORDS = {
  auto: "garment",
  tops: "top",
  bottoms: "bottoms",
  "one-pieces": "dress or one-piece",
} as const;

/**
 * Try-on with a general image model: the saved model shot is the first reference,
 * the customer's garment photo the second. The garment photo may have a messy
 * background, so no separate cleanup step is needed.
 */
export const openRouterTryOn: TryOnProvider = {
  name: `openrouter:${MODEL}`,
  tryOn: ({ garmentUrl, modelShotUrl, category, quality, styling }) =>
    generateImage({
      prompt:
        `Dress the person from the first image in the ${CATEGORY_WORDS[category]} shown in the second image. ` +
        "The second image is a product photo and may have a cluttered background, creases or poor lighting: ignore all of that and use only the garment. " +
        "Reproduce the garment exactly: same colour, fabric, pattern, print, logo, text, stitching and length. Fit it naturally to the body with realistic drape. " +
        "Keep everything else from the first image identical: the same face, hair, skin tone, body, pose, background and lighting. " +
        "Replace only the clothing the garment covers. Photorealistic fashion e-commerce photo, sharp focus." +
        (quality === "max" ? " Take extra care that every printed detail and letter on the garment is copied exactly." : "") +
        (styling ?? ""),
      references: [modelShotUrl, garmentUrl],
    }),
};
