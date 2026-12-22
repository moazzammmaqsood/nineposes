import { defineConfig } from "@trigger.dev/sdk";

export default defineConfig({
  // NinePoses project on Trigger.dev. TRIGGER_PROJECT_REF overrides it.
  project: process.env.TRIGGER_PROJECT_REF ?? "proj_mhoksoebtkauwmwuzesq",
  dirs: ["./src/trigger"],
  maxDuration: 900,
  build: { external: ["sharp"] },
  retries: {
    enabledInDev: false,
    default: { maxAttempts: 2, minTimeoutInMs: 2000, maxTimeoutInMs: 20000, factor: 2 },
  },
});
