# PortfolAI

Brands upload simple garment photos and get back studio photos worn by a fixed roster of AI models.

**Stack:** Next.js 16 on Vercel · Neon Postgres (Drizzle) · Backblaze B2 · Descope · Trigger.dev · FASHN · Nano Banana Pro via OpenRouter · optional AWS Rekognition face check.

## How it works

1. A brand picks models, uploads photos straight to Backblaze through one-time links, and submits (credits are reserved).
2. `process-order` (Trigger.dev) removes each garment's background once, then runs `process-garment` for each garment × model shot, 6 at a time.
3. `process-garment` tries the garment onto the saved model shot with FASHN, optionally re-stages it with Nano Banana Pro (through OpenRouter), checks the face against the model's reference, and retries up to 3 times (later tries with Try-On Max).
4. There is no staff review. When the jobs finish, the order is delivered automatically and images that failed every retry are refunded. The brand approves each image or asks for a redo (2 free per image), and gets a share link.

## Setup

1. Create accounts (EU / Frankfurt region where offered): Vercel, Neon, Backblaze B2 (private bucket), Descope, Trigger.dev, FASHN, OpenRouter.
2. `cp .env.example .env.local` and fill it in.
3. `npm install`
4. `npm run db:push` creates the tables in Neon.
5. In Backblaze, add a CORS rule on the bucket allowing `PUT` from your site's domain (and `http://localhost:3000`).
6. In Descope, make sure the `sign-up-or-in` flow exists and add your domain to approved domains.
7. Build the first models: `npm run roster -- "Lena" female "25-30" slim "Scandinavian woman, shoulder-length blonde hair"`. Check the images in B2, then approve: `UPDATE roster_models SET status = 'approved' WHERE name = 'Lena';`
8. Give your account credits for testing: `UPDATE organizations SET credit_balance = 50;`
9. Run locally: `npm run dev` and, in a second terminal, `npm run trigger:dev`.

## Deploy

- **Vercel:** import the GitHub repo and add every variable from `.env.example`.
- **Trigger.dev:** `npm run trigger:deploy`, and add the same variables in the Trigger.dev dashboard (the jobs run there, not on Vercel).

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Local website |
| `npm run trigger:dev` | Runs the background jobs locally |
| `npm run db:push` | Syncs the schema to the database |
| `npm run roster` | Creates a new AI model and its base shots |
| `npm run typecheck` / `npm run lint` / `npm run build` | Checks |

## Not built yet

- Delivery emails (pick a provider; see the TODO in `src/trigger/process-order.ts`)
- Buying credits (Stripe)
- Inventory (the `garments.attributes` column is the starting point)
