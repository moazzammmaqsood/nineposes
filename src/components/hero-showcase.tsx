"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

// Example images only: these people are stock-photo examples, not NinePoses models.
const FACES = ["/showcase/model-2.webp", "/showcase/model-3.webp", "/showcase/model-chosen.webp"];
const REEL = [...FACES, ...FACES, ...FACES]; // the reel lands on the last face
const LAND = REEL.length - 1;

// 0 garment only · 1 reel spinning · 2 model picked · 3 results shown
type Step = 0 | 1 | 2 | 3;
const TIMELINE: [Step, number][] = [
  [0, 0],
  [1, 900],
  [2, 2900],
  [3, 3500],
];
const LOOP_MS = 9000;

export function HeroShowcase() {
  const [step, setStep] = useState<Step>(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = setTimeout(() => setStep(3), 0);
      return () => clearTimeout(t);
    }
    let timers: ReturnType<typeof setTimeout>[] = [];
    const run = () => {
      timers = TIMELINE.map(([s, at]) => setTimeout(() => setStep(s), at));
      timers.push(setTimeout(run, LOOP_MS));
    };
    run();
    return () => timers.forEach(clearTimeout);
  }, []);

  const landed = step >= 2;

  return (
    <div className="relative mx-auto mt-16 max-w-5xl text-left">
      <span className="absolute -top-3 right-4 z-10 rounded-full bg-white px-3 py-1 text-xs font-medium text-muted shadow-sm ring-1 ring-line">
        Example
      </span>
      <div className="grid grid-cols-2 items-center gap-3 md:grid-cols-[1fr_auto_1fr_auto_2fr] md:gap-4">
        {/* 1. The garment photo */}
        <figure className="card w-full p-3 shadow-sm">
          <div className="relative aspect-[3/4] overflow-hidden rounded-xl">
            <Image src="/showcase/garment.webp" alt="A pink T-shirt on a hanger" fill sizes="240px" className="object-cover" priority />
          </div>
          <figcaption className="mt-3 text-sm font-medium">Your photo</figcaption>
          <p className="text-xs text-muted">Shot on a phone</p>
        </figure>

        <Arrow active={step >= 1} />

        {/* 2. The model reel */}
        <figure className="card w-full p-3 shadow-sm">
          <div
            className={`relative aspect-[4/5] overflow-hidden rounded-xl ring-2 ring-offset-2 transition duration-300 ${
              landed ? "ring-brand-500" : "ring-transparent"
            }`}
          >
            <div
              className="flex h-full flex-col"
              style={{
                transform: `translateY(-${(step === 0 ? 0 : LAND) * 100}%)`,
                transition: step === 1 ? "transform 1.9s cubic-bezier(0.16, 1, 0.3, 1)" : "none",
              }}
            >
              {REEL.map((src, i) => (
                <div key={i} className="relative h-full w-full shrink-0">
                  <Image src={src} alt="" fill sizes="240px" className="object-cover" />
                </div>
              ))}
            </div>
            <span
              className={`absolute bottom-2 left-2 rounded-full bg-brand-500 px-2.5 py-1 text-xs font-medium text-white shadow transition duration-300 ${
                landed ? "scale-100 opacity-100" : "scale-75 opacity-0"
              }`}
            >
              ✓ Selected
            </span>
          </div>
          <figcaption className="mt-3 text-sm font-medium">Pick a model</figcaption>
          <p className="text-xs text-muted">Real people, hired by the day</p>
        </figure>

        <Arrow active={step >= 3} />

        {/* 3. The finished photos */}
        <figure className="card col-span-2 p-3 shadow-xl shadow-brand-500/10 md:col-span-1">
          <div className="grid grid-cols-2 gap-3">
            {["/showcase/result-front.webp", "/showcase/result-detail.webp"].map((src, i) => (
              <div key={src} className="relative aspect-[3/4] overflow-hidden rounded-xl bg-neutral-100">
                <Image
                  src={src}
                  alt={i === 0 ? "The model wearing the T-shirt, full length" : "Close-up of the T-shirt's neckline"}
                  fill
                  sizes="(min-width: 768px) 260px, 45vw"
                  className={`object-cover transition duration-700 ${step >= 3 ? "scale-100 opacity-100 blur-0" : "scale-105 opacity-0 blur-sm"}`}
                  style={{ transitionDelay: step >= 3 ? `${i * 250}ms` : "0ms" }}
                />
                {step < 3 && <div className="absolute inset-0 animate-pulse bg-neutral-100" />}
              </div>
            ))}
          </div>
          <figcaption className="mt-3 text-sm font-medium">Your photoshoot</figcaption>
          <p className="text-xs text-muted">Same garment, studio quality, made with AI</p>
        </figure>
      </div>
    </div>
  );
}

function Arrow({ active }: { active: boolean }) {
  return (
    <div
      aria-hidden
      className={`mx-auto hidden size-10 place-items-center md:grid rounded-full text-white shadow-lg transition duration-300 ${
        active ? "bg-brand-500 shadow-brand-500/30" : "bg-neutral-300 shadow-transparent"
      }`}
    >
      <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M4 10h12m-5-5 5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
