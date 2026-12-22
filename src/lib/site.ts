/** The site's public address, without a trailing slash. Set NEXT_PUBLIC_SITE_URL for previews and local work. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://nineposes.com").replace(/\/+$/, "");

/**
 * Sign-in, sign-up and orders stay closed until this is "true".
 * Turn it on only after the database, storage, auth and AI keys are set.
 */
export const ACCOUNTS_OPEN = process.env.NEXT_PUBLIC_ACCOUNTS_OPEN === "true";

/** Photo uploads and generation need storage, the job runner and the image API. */
export const ORDERS_READY = Boolean(
  process.env.B2_BUCKET && process.env.B2_KEY_ID && process.env.TRIGGER_SECRET_KEY && process.env.OPENROUTER_API_KEY,
);

/** Real identity check. Without it no model goes live. */
export const FACE_CHECK_ON = process.env.FACE_CHECK === "rekognition";
