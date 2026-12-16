import { RekognitionClient, CompareFacesCommand } from "@aws-sdk/client-rekognition";
import type { FaceMatcher } from "./types";

/** AWS Rekognition CompareFaces. Use an EU region, e.g. eu-central-1. */
let _client: RekognitionClient | undefined;
function client() {
  if (!_client) _client = new RekognitionClient({ region: process.env.AWS_REGION ?? "eu-central-1" });
  return _client;
}

// Check current AWS pricing before launch; this is only used for cost logging.
const COST_PER_CHECK_USD = Number(process.env.FACE_CHECK_COST_USD ?? "0.001");

export const rekognitionMatcher: FaceMatcher = {
  name: "aws-rekognition",
  async compare({ referenceBytes, candidateBytes }) {
    const res = await client().send(
      new CompareFacesCommand({
        SourceImage: { Bytes: referenceBytes },
        TargetImage: { Bytes: candidateBytes },
        SimilarityThreshold: 0,
      }),
    );
    const best = Math.max(0, ...(res.FaceMatches ?? []).map((m) => m.Similarity ?? 0));
    return { score: best, costUsd: COST_PER_CHECK_USD };
  },
};

/** Lets the pipeline run before a face-check service is set up. */
export const skipMatcher: FaceMatcher = {
  name: "none",
  compare: async () => ({ score: 100, costUsd: 0 }),
};
