import { FACE_CHECK_ON } from "@/lib/site";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getMyModel } from "@/lib/models/current";
import { presignDownload } from "@/lib/storage/b2";
import { accessFor } from "@/lib/preview";
import { COVERAGE_LABELS, COVERAGE_LEVELS, GARMENT_KINDS, GARMENT_KIND_LABELS } from "@/lib/comfort";
import { approveImage, objectToImage, setPaused, updateComfort, withdraw } from "./actions";

const STATUS: Record<string, { label: string; tone: string }> = {
  draft: { label: "Not finished", tone: "bg-neutral-100 text-muted" },
  pending_verification: { label: "Checking your photos", tone: "bg-amber-50 text-amber-700" },
  live: { label: "Live", tone: "bg-emerald-50 text-emerald-700" },
  paused: { label: "Paused", tone: "bg-neutral-100 text-muted" },
  withdrawn: { label: "Left NinePoses", tone: "bg-neutral-100 text-muted" },
};

async function ModelPortal() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/model");
  const model = await getMyModel(user.id);
  if (!model || model.status === "draft") redirect("/models/join");

  const rows = await db()
    .select({ gen: t.generations, garment: t.garments, brand: t.organizations.name })
    .from(t.generations)
    .innerJoin(t.modelShots, eq(t.generations.modelShotId, t.modelShots.id))
    .innerJoin(t.garments, eq(t.generations.garmentId, t.garments.id))
    .innerJoin(t.organizations, eq(t.garments.orgId, t.organizations.id))
    .where(and(eq(t.modelShots.modelId, model.id), eq(t.generations.status, "succeeded"), eq(t.generations.step, "tryon")))
    .orderBy(desc(t.generations.createdAt))
    .limit(100);

  const [{ blocked }] = await db()
    .select({ blocked: sql<number>`count(*)::int` })
    .from(t.generations)
    .innerJoin(t.modelShots, eq(t.generations.modelShotId, t.modelShots.id))
    .where(and(eq(t.modelShots.modelId, model.id), eq(t.generations.status, "blocked")));

  const items = await Promise.all(
    rows
      .filter((r) => r.gen.outputKey)
      .map(async (r) => ({
        ...r,
        access: accessFor(r.gen),
        imageUrl: await presignDownload(r.gen.outputKey!),
        garmentUrl: await presignDownload(r.garment.rawImageKey),
      })),
  );
  const waiting = items.filter((i) => i.access === "awaiting_model");
  const history = items.filter((i) => i.access !== "awaiting_model");
  const status = STATUS[model.status];

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Hi {model.displayName}</h1>
        <span className={`rounded-full px-3 py-1 text-xs font-medium ${status.tone}`}>{status.label}</span>
        <span className="ml-auto text-sm text-muted">
          Your price: <span className="font-medium text-brand-600">{model.currentPrice} credits</span> per image
        </span>
      </div>

      {model.status === "pending_verification" && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {FACE_CHECK_ON ? (
            <>
              Your selfie didn&apos;t clearly match your photos, so you&apos;re not visible to brands yet.{" "}
              <Link href="/models/join" className="underline">Upload clearer photos</Link>.
            </>
          ) : (
            <>We&apos;re still confirming your identity. You&apos;ll be visible to brands once that&apos;s done.</>
          )}
        </p>
      )}

      <section>
        <h2 className="text-xl font-semibold">Waiting for your review</h2>
        <p className="mt-1 text-sm text-muted">
          Brands only see a watermarked preview until you approve, or until 24 hours pass without an objection. If something is
          wrong, say what, and we&apos;ll make a new image with your note.
        </p>
        {waiting.length === 0 ? (
          <p className="card mt-4 px-6 py-8 text-center text-sm text-muted">Nothing to review right now.</p>
        ) : (
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            {waiting.map((i) => (
              <article key={i.gen.id} className="card overflow-hidden">
                <div className="grid grid-cols-[2fr_1fr] gap-px bg-line">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.imageUrl} alt="Image of you to review" className="aspect-[2/3] w-full bg-white object-cover" />
                  <div className="flex flex-col bg-white p-3 text-xs text-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={i.garmentUrl} alt="The brand's garment" className="aspect-square w-full rounded-lg object-cover" />
                    <p className="mt-2 font-medium text-ink">{i.brand}</p>
                    <p>Unlocks {i.gen.unlockAt ? formatTime(i.gen.unlockAt) : "soon"}</p>
                  </div>
                </div>
                <div className="flex flex-col gap-3 p-4">
                  <form action={approveImage.bind(null, i.gen.id)}>
                    <button className="btn-primary w-full">Approve</button>
                  </form>
                  <form action={objectToImage.bind(null, i.gen.id)} className="flex flex-col gap-2">
                    <textarea
                      name="reason"
                      required
                      minLength={3}
                      maxLength={500}
                      placeholder="What's wrong? e.g. 'neckline too low', 'that's not how I look'"
                      className="input min-h-20"
                    />
                    <button className="btn-secondary">Not OK, remake it</button>
                  </form>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-xl font-semibold">Every image made of you</h2>
        <p className="mt-1 text-sm text-muted">
          {blocked > 0
            ? `${blocked} request${blocked === 1 ? " was" : "s were"} blocked automatically because the garment was outside your limits.`
            : "Requests outside your limits are blocked automatically."}
        </p>
        {history.length === 0 ? (
          <p className="card mt-4 px-6 py-8 text-center text-sm text-muted">No images yet.</p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {history.map((i) => (
              <figure key={i.gen.id} className="card overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={i.imageUrl} alt="Image of you" className="aspect-[2/3] w-full object-cover" />
                <figcaption className="p-3 text-xs">
                  <span className="block font-medium">{i.brand}</span>
                  <span className="text-muted">
                    {i.access === "declined" ? "You sent this back" : i.gen.modelDecision === "approved" ? "Approved by you" : "Approved automatically"}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      <section className="card p-6">
        <h2 className="text-xl font-semibold">Your comfort limits</h2>
        <form action={updateComfort} className="mt-4 flex flex-col gap-5">
          <div className="grid gap-3 md:grid-cols-3">
            {COVERAGE_LEVELS.map((c) => (
              <label key={c} className="flex cursor-pointer gap-3 rounded-xl p-4 ring-2 ring-line has-[:checked]:bg-brand-50 has-[:checked]:ring-brand-500">
                <input type="radio" name="maxCoverage" value={c} defaultChecked={model.maxCoverage === c} className="mt-1 accent-brand-500" />
                <span>
                  <span className="block text-sm font-medium">{COVERAGE_LABELS[c].title}</span>
                  <span className="block text-xs text-muted">{COVERAGE_LABELS[c].body}</span>
                </span>
              </label>
            ))}
          </div>
          <div>
            <h3 className="text-sm font-semibold">Never show me in</h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 md:grid-cols-4">
              {GARMENT_KINDS.map((k) => (
                <label key={k} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="refusedKinds" value={k} defaultChecked={model.refusedKinds.includes(k)} className="accent-brand-500" />
                  {GARMENT_KIND_LABELS[k]}
                </label>
              ))}
            </div>
          </div>
          <button className="btn-primary self-start">Save limits</button>
        </form>
      </section>

      {model.status !== "withdrawn" && (
        <section className="flex flex-wrap items-center gap-3 border-t border-line pt-6">
          {(model.status === "live" || model.status === "paused") && (
            <form action={setPaused.bind(null, model.status === "live")}>
              <button className="btn-secondary">{model.status === "live" ? "Pause new bookings" : "Resume bookings"}</button>
            </form>
          )}
          <form action={withdraw} className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-muted">
              <input type="checkbox" required className="accent-red-600" />
              I understand my photos will be deleted
            </label>
            <button className="btn text-red-700 hover:bg-red-50">Leave NinePoses</button>
          </form>
        </section>
      )}
    </div>
  );
}

function formatTime(d: Date) {
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
}

export default function ModelPortalPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <ModelPortal />
      </Suspense>
    </main>
  );
}
