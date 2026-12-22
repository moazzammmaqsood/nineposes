import Link from "next/link";
import { HeroShowcase } from "@/components/hero-showcase";
import { Logo } from "@/components/logo";

const STEPS = [
  { n: "01", title: "Snap your garment", body: "Any phone photo works. Flat on a bed, on a hanger, crumpled background, it's fine." },
  { n: "02", title: "Hire a real model", body: "Choose from real people who model for brands, and hire one for 1 to 3 days at the rate she sets." },
  { n: "03", title: "Approve or redo", body: "Studio-quality photos land in your gallery in minutes. Keep what you like, redo the rest for free." },
];

const FEATURES = [
  { title: "Real, consenting models", body: "Every model is identity-checked, signs a likeness licence and sets their own limits. Every image is marked as AI-generated." },
  { title: "True to the garment", body: "Colour, print, logo and fit are copied from your photo. Each image is checked automatically." },
  { title: "Any scene", body: "Clean studio by default, or describe a street, beach or café and we place the model there." },
  { title: "Hire by the day", body: "Hire a model for 1 to 3 days at the rate she sets, and make up to 30 photos a day with her. Photos we can't make don't count." },
];


export default function Home() {
  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-[520px] max-w-4xl rounded-full bg-brand-200/40 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-6 pb-20 pt-20 text-center md:pt-28">
          <span className="eyebrow">AI photoshoots for apparel brands</span>
          <h1 className="mx-auto mt-6 max-w-4xl text-5xl font-semibold tracking-tight text-ink md:text-7xl">
            From phone photo to <span className="text-brand-500">studio shoot</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted">
            Upload simple pictures of your garments. Get back professional photos on real models you hire
            by the day.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/orders/new" className="btn-primary px-6 py-3 text-base">Start a photoshoot</Link>
            <a href="/brands/demo" className="btn-secondary px-6 py-3 text-base">Try the demo</a>
          </div>

          <HeroShowcase />
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="border-t border-line bg-neutral-50/60">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="max-w-xl text-3xl font-semibold tracking-tight md:text-4xl">Three steps. No studio.</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="card p-6">
                <span className="font-mono text-sm text-brand-500">{s.n}</span>
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Models */}
      <section id="models" className="mx-auto max-w-6xl px-6 py-24">
        <div className="grid items-center gap-12 md:grid-cols-2">
          <div>
            <span className="eyebrow">For models</span>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">Model from home. Get paid when brands hire you.</h2>
            <p className="mt-4 text-muted">
              Upload nine photos once and set your own daily rate. Brands hire you for 1 to 3 days and you keep 70%. You
              choose what you&apos;re comfortable wearing, from modest and traditional only to everything, and you review every
              image of you before brands can use it.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/models/join" className="btn-primary">Become a model</Link>
              <a href="/models/demo" className="btn-secondary">Try the model app</a>
            </div>
          </div>
          <blockquote className="rounded-3xl bg-brand-50 p-10 md:p-12">
            <p className="text-3xl font-semibold leading-tight tracking-tight text-ink md:text-4xl">
              We believe AI can never replace <span className="text-brand-500">human beauty</span>.
            </p>
            <p className="mt-6 text-sm leading-relaxed text-muted">
              So every photo on NinePoses starts with a real person, who agreed to it, set their own limits, and gets paid for it.
            </p>
          </blockquote>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-4 px-6 py-20 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <div key={f.title} className="p-6">
              <div className="mb-4 h-1 w-10 rounded-full bg-brand-500" />
              <h3 className="text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="px-6 pb-24">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-ink px-8 py-16 text-center text-white">
          <div aria-hidden className="absolute -bottom-32 left-1/2 h-64 w-[640px] -translate-x-1/2 rounded-full bg-brand-500/50 blur-3xl" />
          <h2 className="relative text-3xl font-semibold tracking-tight md:text-5xl">Your next photoshoot is a photo away</h2>
          <p className="relative mx-auto mt-4 max-w-lg text-white/70">Upload your first garment and see it on our models in minutes.</p>
          <Link href="/orders/new" className="btn-primary relative mt-8 px-6 py-3 text-base">Get started</Link>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 py-10 text-sm text-muted md:flex-row md:items-center">
          <Logo />
          <p>© 2026 NinePoses</p>
        </div>
      </footer>
    </main>
  );
}
