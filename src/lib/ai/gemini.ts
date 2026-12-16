import { GoogleGenAI } from "@google/genai";
import type { ImageEditProvider } from "./types";

/**
 * Nano Banana Pro (Gemini 3 Pro Image). About $0.134 per 1K/2K image.
 * The model id is configurable because Google renames preview models.
 */
const MODEL = process.env.GEMINI_IMAGE_MODEL ?? "gemini-3-pro-image-preview";
const COST_PER_IMAGE_USD = 0.134;

let _ai: GoogleGenAI | undefined;
function ai() {
  if (!_ai) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
    _ai = new GoogleGenAI({ apiKey });
  }
  return _ai;
}

async function toInline(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not fetch reference image (${res.status})`);
  const mimeType = res.headers.get("content-type") ?? "image/png";
  return { inlineData: { mimeType, data: Buffer.from(await res.arrayBuffer()).toString("base64") } };
}

export async function generateImage(parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>) {
  const response = await ai().models.generateContent({
    model: MODEL,
    contents: [{ role: "user", parts }],
    config: { responseModalities: ["IMAGE"] },
  });
  const image = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (!image?.inlineData?.data) throw new Error("Gemini returned no image");
  return {
    bytes: new Uint8Array(Buffer.from(image.inlineData.data, "base64")),
    mimeType: image.inlineData.mimeType ?? "image/png",
    costUsd: COST_PER_IMAGE_USD,
  };
}

export const geminiEditor: ImageEditProvider = {
  name: "gemini-nano-banana-pro",
  async editScene({ imageUrl, referenceUrls, prompt }) {
    const parts = [
      await toInline(imageUrl),
      ...(await Promise.all(referenceUrls.map(toInline))),
      {
        text:
          `${prompt}\n\nKeep the person's face, hair, body and the garment exactly as in the first image. ` +
          "Do not change the garment's colour, print, logo or fit. Photorealistic fashion e-commerce photo.",
      },
    ];
    return generateImage(parts);
  },
};
