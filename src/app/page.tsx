import Link from "next/link";
import { GarmentFlat, ModelFigure } from "@/components/illustrations";
import { Logo } from "@/components/logo";

const STEPS = [
  { n: "01", title: "Snap your garment", body: "Any phone photo works. Flat on a bed, on a hanger, crumpled background, it's fine." },
  { n: "02", title: "Pick real models", body: "Choose from real people who have signed up to model for brands. The same faces appear across your whole catalogue." },
  { n: "03", title: "Approve or redo", body: "Studio-quality photos land in your gallery in minutes. Keep what you like, redo the rest for free." },
];

const FEATURES = [
  { title: "Real, consenting models", body: "Every model is identity-checked, signs a likeness licence and sets their own limits. Every image is marked as AI-generated." },
  { title: "True to the garment", body: "Colour, print, logo and fit are copied from your photo. Each image is checked automatically." },
  { title: "Any scene", body: "Clean studio by default, or describe a street, beach or café and we place the model there." },
  { title: "Pay per photo", body: "One credit is one finished image. Images we can't generate are refunded automatically." },
];

const ROSTER = [
  { tone: "#e8c4a8", hair: "#d9b26a" },
  { tone: "#8d5a3b", hair: "#1b1411" },
  { tone: "#c9a58a", hair: "#2b211c" },
  { tone: "#f0d2bd", hair: "#5a3a26" },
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
            Upload simple pictures of your garments. Get back professional photos on real models, who are paid for every
            image you keep.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/orders/new" className="btn-primary px-6 py-3 text-base">Start a photoshoot</Link>
            <Link href="#how" className="btn-secondary px-6 py-3 text-base">See how it works</Link>
          </div>

          {/* Before / after preview */}
          <div className="mx-auto mt-16 grid max-w-5xl items-center gap-6 md:grid-cols-[1fr_auto_2fr]">
            <div className="card mx-auto w-full max-w-xs p-4 text-left shadow-sm md:max-w-none">
              <div className="grid aspect-[3/4] place-items-center rounded-xl bg-[repeating-linear-gradient(45deg,#f4f4f6,#f4f4f6_10px,#ededf1_10px,#ededf1_20px)]">
                <GarmentFlat className="w-2/3" />
              </div>
              <p className="mt-3 text-sm font-medium">Your photo</p>
              <p className="text-xs text-muted">Phone shot, messy background</p>
            </div>
            <div aria-hidden className="mx-auto grid size-12 place-items-center rounded-full bg-brand-500 text-white shadow-lg shadow-brand-500/30">
              <svg viewBox="0 0 20 20" className="size-5 rotate-90 md:rotate-0" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 10h12m-5-5 5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="card p-4 text-left shadow-xl shadow-brand-500/10">
              <div className="grid grid-cols-3 gap-3">
                {ROSTER.slice(0, 3).map((r, i) => (
                  <div key={i} className="grid aspect-[3/4] place-items-end overflow-hidden rounded-xl bg-gradient-to-b from-neutral-100 to-neutral-200">
                    <ModelFigure tone={r.tone} hair={r.hair} className="h-[92%] w-full" />
                  </div>
                ))}
              </div>
              <p className="mt-3 text-sm font-medium">Your photoshoot</p>
              <p className="text-xs text-muted">Same garment, three models, studio lighting</p>
            </div>
          </div>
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
            <h2 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">Model from home. Get paid for every photo.</h2>
            <p className="mt-4 text-muted">
              Upload nine photos once. Brands pick you for their products and you earn a share of every image they keep. You
              choose what you&apos;re comfortable wearing, from modest and traditional only to everything, and you review every
              image of you before brands can use it.
            </p>
            <Link href="/models/join" className="btn-primary mt-6">Become a model</Link>
          </div>
          <div className="grid grid-cols-4 gap-3">
            {ROSTER.map((r, i) => (
              <div key={i} className="grid aspect-[3/5] place-items-end overflow-hidden rounded-2xl bg-gradient-to-b from-brand-50 to-brand-100">
                <ModelFigure tone={r.tone} hair={r.hair} className="h-[90%] w-full" />
              </div>
            ))}
          </div>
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
