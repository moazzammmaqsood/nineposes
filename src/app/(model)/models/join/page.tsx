import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getMyModel } from "@/lib/models/current";
import { JoinForm } from "./join-form";
import { NotReady } from "@/components/not-ready";
import { ORDERS_READY, ordersMissing } from "@/lib/site";

async function JoinContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/models/join");
  const model = await getMyModel(user.id);
  if (model && model.status !== "draft") redirect("/model");
  if (!ORDERS_READY) return <NotReady what="Model sign-up" missing={ordersMissing()} />;
  return (
    <JoinForm
      initial={
        model
          ? {
              displayName: model.displayName,
              gender: model.gender,
              ageRange: model.ageRange,
              bodyType: model.bodyType,
              bio: model.bio,
              maxCoverage: model.maxCoverage,
              refusedKinds: model.refusedKinds,
            }
          : null
      }
    />
  );
}

export default function JoinPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <span className="eyebrow">Become a model</span>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">Get paid every time a brand picks you</h1>
      <p className="mb-10 mt-3 max-w-2xl text-muted">
        Upload nine photos once. Brands choose you for their product photos, and you earn a share of every image they keep.
        You decide what you&apos;re comfortable wearing, and you can see every image made of you.
      </p>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <JoinContent />
      </Suspense>
    </main>
  );
}
