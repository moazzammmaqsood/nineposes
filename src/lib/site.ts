/** The site's public address, without a trailing slash. Set NEXT_PUBLIC_SITE_URL for previews and local work. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://nineposes.com").replace(/\/+$/, "");

/**
 * Sign-in, sign-up and orders stay closed until this is "true".
 * Turn it on only after the database, storage, auth and AI keys are set.
 */
export const ACCOUNTS_OPEN = process.env.NEXT_PUBLIC_ACCOUNTS_OPEN === "true";

/** What photo orders still need, by name only. Empty when orders can run. */
export function ordersMissing(): string[] {
  const e = process.env;
  const missing: string[] = [];
  if (!(e.B2_BUCKET && e.B2_KEY_ID && e.B2_APPLICATION_KEY && /^https:\/\//.test(e.B2_ENDPOINT ?? "")))
    missing.push("Photo storage (Backblaze settings; the endpoint must start with https://)");
  if (!e.TRIGGER_SECRET_KEY) missing.push("Background jobs (TRIGGER_SECRET_KEY from Trigger.dev)");
  if (!e.OPENROUTER_API_KEY) missing.push("Image generation (OPENROUTER_API_KEY)");
  return missing;
}

/** Photo uploads and generation need storage, the job runner and the image API. */
export const ORDERS_READY = ordersMissing().length === 0;

/** Real identity check. Without it no model goes live. */
export const FACE_CHECK_ON = process.env.FACE_CHECK === "rekognition";
