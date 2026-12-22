"use client";

import { Descope } from "@descope/nextjs-sdk";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { OpeningSoon } from "@/components/opening-soon";
import { ACCOUNTS_OPEN } from "@/lib/site";

function SignIn() {
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/orders";
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="mb-2 text-center text-3xl font-semibold tracking-tight">Welcome</h1>
      <p className="mb-8 text-center text-sm text-muted">Sign in or create your brand account.</p>
      <div className="card p-6 shadow-xl shadow-brand-500/5">
      <Descope flowId="sign-up-or-in" onSuccess={() => router.replace(next.startsWith("/") ? next : "/orders")} />
      </div>
    </main>
  );
}

export default function Page() {
  if (!ACCOUNTS_OPEN) return <OpeningSoon />;
  return (
    <Suspense>
      <SignIn />
    </Suspense>
  );
}
