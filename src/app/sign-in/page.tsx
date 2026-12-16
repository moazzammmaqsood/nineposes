"use client";

import { Descope } from "@descope/nextjs-sdk";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

function SignIn() {
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/orders";
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <Descope flowId="sign-up-or-in" onSuccess={() => router.replace(next.startsWith("/") ? next : "/orders")} />
    </main>
  );
}

export default function Page() {
  return (
    <Suspense>
      <SignIn />
    </Suspense>
  );
}
