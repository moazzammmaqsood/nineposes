/**
 * Provider interfaces. Jobs only talk to these, so a provider can be swapped
 * by writing one new file and changing src/lib/ai/index.ts.
 * Inputs are image URLs (short-lived B2 links); outputs are saved into B2 by the job.
 */
/** A provider answers with either a URL to download or the image bytes. */
export type ProviderResult = { costUsd: number; providerJobId?: string } & (
  | { outputUrl: string }
  | { bytes: Uint8Array; mimeType: string }
);

export interface GarmentCleaner {
  readonly name: string;
  removeBackground(input: { imageUrl: string }): Promise<ProviderResult>;
}

export interface TryOnProvider {
  readonly name: string;
  tryOn(input: {
    garmentUrl: string;
    modelShotUrl: string;
    category: "auto" | "tops" | "bottoms" | "one-pieces";
    quality: "standard" | "max";
    seed?: number;
    /** Extra styling instructions, e.g. to respect a model's modesty limit. */
    styling?: string;
  }): Promise<ProviderResult>;
}

export interface ImageEditProvider {
  readonly name: string;
  /** Returns raw bytes because the provider answers inline rather than with a URL. */
  editScene(input: {
    imageUrl: string;
    referenceUrls: string[];
    prompt: string;
  }): Promise<{ bytes: Uint8Array; mimeType: string; costUsd: number }>;
}

export interface FaceMatcher {
  readonly name: string;
  /** Similarity 0 to 100 between the largest face in each image. */
  compare(input: { referenceBytes: Uint8Array; candidateBytes: Uint8Array }): Promise<{ score: number; costUsd: number }>;
}
