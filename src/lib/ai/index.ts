import { fashnCleaner, fashnTryOn } from "./fashn";
import { openRouterEditor, openRouterTryOn } from "./openrouter";
import { rekognitionMatcher, skipMatcher } from "./face-match";
import type { GarmentCleaner } from "./types";

const useFashn = process.env.TRYON_PROVIDER === "fashn";

/** The one place that decides which provider handles each step. */
export const providers = {
  /** Null = skip background cleanup; the default try-on model ignores messy backgrounds. */
  cleaner: (useFashn ? fashnCleaner : null) as GarmentCleaner | null,
  tryOn: useFashn ? fashnTryOn : openRouterTryOn,
  sceneEditor: openRouterEditor,
  faceMatcher: process.env.FACE_CHECK === "rekognition" ? rekognitionMatcher : skipMatcher,
};

/** Outputs scoring under this are retried, then dropped and refunded. */
export const FACE_MATCH_THRESHOLD = Number(process.env.FACE_MATCH_THRESHOLD ?? "90");
export const MAX_ATTEMPTS = 3;

export type { ProviderResult } from "./types";
