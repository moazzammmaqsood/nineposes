/** The site's public address, without a trailing slash. Set NEXT_PUBLIC_SITE_URL for previews and local work. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://nineposes.com").replace(/\/+$/, "");
