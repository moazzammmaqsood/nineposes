import { COVERAGE_LEVELS, GARMENT_KINDS, UNKNOWN_GARMENT, type GarmentClassification } from "@/lib/comfort";

/**
 * Classifies a garment photo's coverage and type with a vision model on OpenRouter,
 * so a model's comfort limits can be checked before any image of them is generated.
 */
const MODEL = process.env.OPENROUTER_CLASSIFIER_MODEL ?? "google/gemini-2.5-flash";

const PROMPT = `You classify a single garment from a product photo for a fashion photoshoot service.
Answer with JSON only: {"coverage": "...", "kind": "...", "reason": "..."}.
coverage, judged by how the garment would look when worn:
- "modest": covers arms to at least the elbow and legs to below the knee, no low neckline, no bare midriff, not sheer. Traditional and modest wear such as abaya, shalwar kameez, long kurta, maxi dress with sleeves.
- "standard": ordinary everyday or formal wear that is not revealing: t-shirts, sleeveless tops, knee-length shorts or skirts, jeans, suits.
- "revealing": swimwear, lingerie or underwear, crop tops, very short skirts or shorts, sheer or cut-out pieces, low necklines.
If unsure between two levels, choose the more revealing one.
kind: one of ${GARMENT_KINDS.map((k) => `"${k}"`).join(", ")}.
reason: one short sentence.`;

export async function classifyGarment(imageUrl: string): Promise<GarmentClassification> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set");
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "X-Title": "NinePoses" },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: PROMPT },
              { type: "image_url", image_url: { url: imageUrl } },
            ],
          },
        ],
      }),
    });
    if (!res.ok) return UNKNOWN_GARMENT;
    const body = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const raw = body.choices?.[0]?.message?.content ?? "";
    const parsed = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)) as Partial<GarmentClassification>;
    if (!COVERAGE_LEVELS.includes(parsed.coverage as never) || !GARMENT_KINDS.includes(parsed.kind as never)) {
      return UNKNOWN_GARMENT;
    }
    return { coverage: parsed.coverage!, kind: parsed.kind!, reason: String(parsed.reason ?? "").slice(0, 300) };
  } catch {
    return UNKNOWN_GARMENT;
  }
}
