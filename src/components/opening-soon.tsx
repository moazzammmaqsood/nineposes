import Link from "next/link";

export function OpeningSoon() {
  return (
    <main className="mx-auto max-w-xl px-6 py-20 text-center">
      <span className="eyebrow">Opening soon</span>
      <h1 className="mt-6 text-4xl font-semibold tracking-tight">Accounts aren&apos;t open yet</h1>
      <p className="mt-4 text-muted">
        We&apos;re getting NinePoses ready for brands and models. Until then, you can try both apps with sample photos.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <a href="/brands/demo" className="btn-primary">Try the brand app</a>
        <a href="/models/demo" className="btn-secondary">Try the model app</a>
      </div>
      <p className="mt-8 text-sm text-muted">
        <Link href="/" className="underline">Back to the home page</Link>
      </p>
    </main>
  );
}
