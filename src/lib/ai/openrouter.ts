import type { ImageEditProvider } from "./types";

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
      "X-Title": "PortfolAI",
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
