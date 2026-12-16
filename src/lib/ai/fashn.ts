import type { GarmentCleaner, ProviderResult, TryOnProvider } from "./types";

/**
 * Optional: FASHN dedicated try-on (not used by default). To use it, set
 * TRYON_PROVIDER=fashn and FASHN_API_KEY.
 * FASHN API: https://docs.fashn.ai
 * POST /v1/run starts a job; GET /v1/status/{id} returns its state.
 * Credits are $0.075 each; the x-fashn-credits-used header reports usage.
 */
const BASE = "https://api.fashn.ai/v1";
const USD_PER_CREDIT = 0.075;
const POLL_MS = 3000;
const TIMEOUT_MS = 4 * 60 * 1000;

type RunResponse = { id: string; error?: { name: string; message: string } | null };
type StatusResponse = {
  id: string;
  status: "starting" | "in_queue" | "processing" | "completed" | "failed" | "canceled" | "time_out";
  output?: string[];
  error?: { name: string; message: string } | null;
};

function apiKey() {
  const k = process.env.FASHN_API_KEY;
  if (!k) throw new Error("FASHN_API_KEY is not set");
  return k;
}

async function run(modelName: string, inputs: Record<string, unknown>, defaultCredits: number): Promise<ProviderResult> {
  const res = await fetch(`${BASE}/run`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model_name: modelName, inputs }),
  });
  const body = (await res.json()) as RunResponse;
  if (!res.ok || body.error) {
    throw new Error(`FASHN ${modelName} rejected the job: ${body.error?.message ?? res.status}`);
  }
  const credits = Number(res.headers.get("x-fashn-credits-used") ?? defaultCredits) || defaultCredits;

  const started = Date.now();
  while (Date.now() - started < TIMEOUT_MS) {
    await new Promise((r) => setTimeout(r, POLL_MS));
    const s = await fetch(`${BASE}/status/${body.id}`, { headers: { Authorization: `Bearer ${apiKey()}` } });
    const status = (await s.json()) as StatusResponse;
    if (status.status === "completed" && status.output?.length) {
      return { outputUrl: status.output[0], costUsd: credits * USD_PER_CREDIT, providerJobId: body.id };
    }
    if (status.status === "failed" || status.status === "canceled" || status.status === "time_out") {
      // Failed FASHN jobs are not charged.
      throw new Error(`FASHN ${modelName} ${status.status}: ${status.error?.message ?? "no detail"}`);
    }
  }
  throw new Error(`FASHN ${modelName} timed out after ${TIMEOUT_MS / 1000}s`);
}

export const fashnCleaner: GarmentCleaner = {
  name: "fashn",
  removeBackground: ({ imageUrl }) => run("background-remove", { image: imageUrl }, 1),
};

export const fashnTryOn: TryOnProvider = {
  name: "fashn",
  tryOn: ({ garmentUrl, modelShotUrl, category, quality, seed }) =>
    quality === "max"
      ? run("tryon-max", { model_image: modelShotUrl, product_image: garmentUrl }, 1)
      : run(
          "tryon-v1.6",
          {
            model_image: modelShotUrl,
            garment_image: garmentUrl,
            category,
            garment_photo_type: "auto",
            mode: "quality",
            seed: seed ?? 42,
            num_samples: 1,
            output_format: "png",
          },
          1,
        ),
};
