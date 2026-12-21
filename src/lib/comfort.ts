/**
 * Comfort limits: what a model agrees to be shown wearing.
 * Shared by the model sign-up form, the brand model browser and the pipeline.
 */

/** How much a garment reveals, from most to least covered. */
export const COVERAGE_LEVELS = ["modest", "standard", "revealing"] as const;
export type Coverage = (typeof COVERAGE_LEVELS)[number];

export const COVERAGE_LABELS: Record<Coverage, { title: string; body: string }> = {
  modest: {
    title: "Modest and traditional only",
    body: "Long sleeves or elbow-length, below-knee lengths, no low necklines, sheer fabric or bare midriff. Includes traditional and modest wear.",
  },
  standard: {
    title: "Everyday clothing",
    body: "Normal everyday and formal wear, including short sleeves, sleeveless tops and knee-length shorts or skirts. Nothing revealing.",
  },
  revealing: {
    title: "Everything, including swimwear",
    body: "Also swimwear, lingerie, crop tops and sheer or very short pieces. You can still refuse specific types below.",
  },
};

export const GARMENT_KINDS = [
  "everyday",
  "formal",
  "traditional",
  "activewear",
  "sleepwear",
  "swimwear",
  "lingerie",
] as const;
export type GarmentKind = (typeof GARMENT_KINDS)[number];

export const GARMENT_KIND_LABELS: Record<GarmentKind, string> = {
  everyday: "Everyday wear",
  formal: "Formal and evening wear",
  traditional: "Traditional and cultural wear",
  activewear: "Sports and activewear",
  sleepwear: "Sleepwear and loungewear",
  swimwear: "Swimwear",
  lingerie: "Lingerie and underwear",
};

export type GarmentClassification = { coverage: Coverage; kind: GarmentKind; reason: string };

export type ComfortLimits = { maxCoverage: Coverage; refusedKinds: GarmentKind[] };

/** Unknown garments are treated as revealing, so modest models are never put at risk by a failed check. */
export const UNKNOWN_GARMENT: GarmentClassification = { coverage: "revealing", kind: "everyday", reason: "Could not classify" };

export function isAllowed(limits: ComfortLimits, garment: GarmentClassification | null): { ok: boolean; why?: string } {
  const g = garment ?? UNKNOWN_GARMENT;
  if (COVERAGE_LEVELS.indexOf(g.coverage) > COVERAGE_LEVELS.indexOf(limits.maxCoverage)) {
    return { ok: false, why: `Garment is ${g.coverage}; model allows up to ${limits.maxCoverage}` };
  }
  if (limits.refusedKinds.includes(g.kind)) {
    return { ok: false, why: `Model has opted out of ${GARMENT_KIND_LABELS[g.kind].toLowerCase()}` };
  }
  return { ok: true };
}

/** Extra try-on instructions so the rest of the outfit respects the model's limit. */
export function stylingFor(limits: ComfortLimits): string {
  if (limits.maxCoverage === "modest") {
    return " Style the rest of the outfit modestly: keep arms covered to at least the elbow, legs covered below the knee, no low neckline, no bare midriff and no sheer fabric. Do not show more skin than in the first image.";
  }
  if (limits.maxCoverage === "standard") {
    return " Keep the rest of the outfit everyday and non-revealing. Do not show more skin than the garment requires.";
  }
  return "";
}

/** The nine poses every model uploads. */
export const POSES = [
  { key: "front", label: "Front", hint: "Facing the camera, arms relaxed, head to feet" },
  { key: "three_quarter_left", label: "Three-quarter left", hint: "Turned halfway to your left" },
  { key: "three_quarter_right", label: "Three-quarter right", hint: "Turned halfway to your right" },
  { key: "side_left", label: "Side left", hint: "Left shoulder to the camera" },
  { key: "side_right", label: "Side right", hint: "Right shoulder to the camera" },
  { key: "back", label: "Back", hint: "Back to the camera" },
  { key: "close_up", label: "Close-up", hint: "Head and shoulders, looking at the camera" },
  { key: "seated", label: "Seated", hint: "Sitting on a plain stool or chair" },
  { key: "walking", label: "Walking", hint: "Mid-step towards the camera" },
] as const;
export type PoseKey = (typeof POSES)[number]["key"];
