export function NotReady({ what }: { what: string }) {
  return (
    <main className="mx-auto max-w-xl px-6 py-20 text-center">
      <span className="eyebrow">Almost there</span>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">{what} opens soon</h1>
      <p className="mt-4 text-muted">Your account is ready. We&apos;ll switch this on shortly.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <a href="/brands/demo" className="btn-secondary">Try the brand app</a>
        <a href="/models/demo" className="btn-secondary">Try the model app</a>
      </div>
    </main>
  );
}
