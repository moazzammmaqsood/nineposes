"use client";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-6 py-20 text-center">
      <span className="eyebrow">Something went wrong</span>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">This page couldn&apos;t load</h1>
      <p className="mt-4 text-muted">Please try again in a moment. If it keeps happening, send us this code.</p>
      {error.digest && <p className="mt-4 font-mono text-sm">{error.digest}</p>}
      <div className="mt-8 flex justify-center gap-3">
        <button onClick={reset} className="btn-primary">Try again</button>
        <a href="/" className="btn-secondary">Home</a>
      </div>
    </main>
  );
}
