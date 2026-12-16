import { fashnCleaner, fashnTryOn } from "./fashn";
import { openRouterEditor } from "./openrouter";
import { rekognitionMatcher, skipMatcher } from "./face-match";

/** The one place that decides which provider handles each step. */
export const providers = {
  cleaner: fashnCleaner,
  tryOn: fashnTryOn,
  sceneEditor: openRouterEditor,
  faceMatcher: process.env.FACE_CHECK === "rekognition" ? rekognitionMatcher : skipMatcher,
};

/** Outputs scoring under this are retried, then flagged for a person. */
export const FACE_MATCH_THRESHOLD = Number(process.env.FACE_MATCH_THRESHOLD ?? "90");
export const MAX_ATTEMPTS = 3;

export type { ProviderResult } from "./types";
