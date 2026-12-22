# NinePoses

Brands upload simple garment photos and get back studio photos worn by a fixed roster of AI models.

**Stack:** Next.js 16 on Vercel · Neon Postgres (Drizzle) · Backblaze B2 · Descope · Trigger.dev · Nano Banana Pro via OpenRouter (FASHN optional) · optional AWS Rekognition face check.

## How it works

**Models**
1. A person signs up at `/models/join`: profile, comfort limits (modest and traditional only, everyday, or everything; plus garment types they refuse), nine poses, a live selfie and the likeness licence.
2. The selfie is face-matched against their photos. If it matches they go live; otherwise they stay hidden until they re-upload.
3. In the portal at `/model` they review every image of themselves, approve it or say what's wrong, change their limits, pause, or leave (photos deleted).

**Brands**
1. A brand picks live models and poses, uploads garment photos straight to Backblaze, and submits (credits are reserved).
2. `process-order` (Trigger.dev) classifies each garment's coverage and type with a vision model, then runs `process-garment` for each garment × pose, 6 at a time.
3. `process-garment` re-checks the model's limits (outside them = blocked and refunded), dresses the model's pose in the garment with Nano Banana Pro via OpenRouter, styles the rest of the outfit to the model's limit, checks the face, and retries up to 3 times.
4. The brand sees a watermarked preview. The image unlocks when the model approves, or after 24 hours with no objection.
5. If the model objects, their note is fed into a new image, which gets a fresh 24 hours. After 3 objections the brand is refunded for that image.
6. The brand approves each unlocked image or asks for a redo (2 free per image) and gets a share link.

## Setup

1. Create accounts (EU / Frankfurt region where offered): Vercel, Neon, Backblaze B2 (private bucket), Descope, Trigger.dev, OpenRouter. For the identity check, an AWS account for Rekognition.
2. `cp .env.example .env.local` and fill it in. **Set `FACE_CHECK=rekognition` before any real model signs up**; without it every selfie passes.
3. `npm install`
4. `npm run db:push` creates the tables in Neon. Without a local setup, paste `drizzle/0000_init.sql` into Neon's SQL Editor instead.
5. In Backblaze, add a CORS rule on the bucket allowing `PUT` from `https://nineposes.com` (and `http://localhost:3000`).
6. In Descope, make sure the `sign-up-or-in` flow exists and add your domain to approved domains.
7. Sign up as a test model at `/models/join` with your own photos.
8. Give a brand account credits for testing: `UPDATE organizations SET credit_balance = 50;`
9. Run locally: `npm run dev` and, in a second terminal, `npm run trigger:dev`.

## Deploy to nineposes.com

1. **Vercel:** import the GitHub repo and add every variable from `.env.example`, with `NEXT_PUBLIC_SITE_URL=https://nineposes.com`. Keep `NEXT_PUBLIC_ACCOUNTS_OPEN=false` (sign-in shows "Opening soon") until every other key works, then set it to `true` and redeploy.
2. **Domain:** in Vercel, Project → Settings → Domains, add `nineposes.com` and `www.nineposes.com` (redirect www to the bare domain). Vercel shows the DNS records to add at your registrar, usually an `A` record for `@` and a `CNAME` for `www`.
3. **Descope:** add `nineposes.com` to Approved Domains and `https://nineposes.com/sign-in` as a redirect URL.
4. **Backblaze:** add `https://nineposes.com` to the bucket's CORS rule for `PUT`.
5. **Trigger.dev:** `npm run trigger:deploy`, and add the same variables in the Trigger.dev dashboard (the jobs run there, not on Vercel).
6. **Email (later):** when an email service is chosen, verify `nineposes.com` there (SPF and DKIM records) so alerts come from `@nineposes.com`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Local website |
| `npm run trigger:dev` | Runs the background jobs locally |
| `npm run db:push` | Syncs the schema to the database |
| `npm run typecheck` / `npm run lint` / `npm run build` | Checks |

## Not built yet

- Delivery emails (pick a provider; see the TODO in `src/trigger/process-order.ts`)
- Buying credits (Stripe)
- **Pricing is changing to hires only:** a brand hires a model for 1 to 3 days at her own daily rate (minimum €25, up to 30 photos a day), and she keeps 70%. Per-photo credits, `base_price` and `current_price` go away. Needs a `hires` table, Stripe Checkout and Stripe Connect payouts.
- Email alerts to models when an image is waiting for review
- Offering the brand a different model after 3 objections (today it's a refund)
- Inventory (the `garments.attributes` column is the starting point)
