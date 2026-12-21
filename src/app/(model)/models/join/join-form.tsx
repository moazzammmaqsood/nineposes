"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  COVERAGE_LABELS,
  COVERAGE_LEVELS,
  GARMENT_KINDS,
  GARMENT_KIND_LABELS,
  POSES,
  type Coverage,
  type GarmentKind,
} from "@/lib/comfort";

type Profile = {
  displayName: string;
  gender: string;
  ageRange: string;
  bodyType: string;
  bio: string;
  maxCoverage: Coverage;
  refusedKinds: string[];
};

const EMPTY: Profile = { displayName: "", gender: "", ageRange: "", bodyType: "", bio: "", maxCoverage: "modest", refusedKinds: [] };
const SLOTS = [...POSES.map((p) => p.key), "selfie"] as const;
type Slot = (typeof SLOTS)[number];

export function JoinForm({ initial }: { initial: Profile | null }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [profile, setProfile] = useState<Profile>(initial ?? EMPTY);
  const [files, setFiles] = useState<Partial<Record<Slot, File>>>({});
  const [signedName, setSignedName] = useState("");
  const [confirm, setConfirm] = useState({ adult: false, identity: false, licence: false });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setProfile((p) => ({ ...p, [k]: v }));
  const toggleKind = (k: GarmentKind) =>
    set("refusedKinds", profile.refusedKinds.includes(k) ? profile.refusedKinds.filter((x) => x !== k) : [...profile.refusedKinds, k]);

  async function saveProfile() {
    setError(null);
    setBusy("Saving");
    try {
      await postJson("/api/models/profile", profile);
      setStep(3);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  }

  async function submit() {
    setError(null);
    try {
      setBusy("Uploading photos");
      const list = SLOTS.map((slot) => ({ slot, file: files[slot]! }));
      const { uploads } = await postJson("/api/models/uploads", {
        files: list.map(({ slot, file }) => ({ slot, contentType: file.type, size: file.size })),
      });
      await Promise.all(
        uploads.map(async (u: { slot: Slot; url: string }) => {
          const file = files[u.slot]!;
          const res = await fetch(u.url, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
          if (!res.ok) throw new Error(`Upload failed for ${u.slot}`);
        }),
      );
      setBusy("Checking it's you");
      const keyOf = (slot: Slot) => uploads.find((u: { slot: Slot }) => u.slot === slot).key as string;
      const result = await postJson("/api/models/submit", {
        shots: POSES.map((p) => ({ pose: p.key, key: keyOf(p.key) })),
        selfieKey: keyOf("selfie"),
        signedName,
        confirmAdult: confirm.adult,
        confirmIdentity: confirm.identity,
        confirmLicence: confirm.licence,
      });
      router.push(result.verified ? "/model?welcome=1" : "/model?pending=1");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(null);
    }
  }

  const profileReady = profile.displayName.trim().length >= 2 && profile.gender && profile.ageRange && profile.bodyType;
  const photosReady = SLOTS.every((s) => files[s]);
  const consentReady = confirm.adult && confirm.identity && confirm.licence && signedName.trim().length >= 3;

  return (
    <div className="flex flex-col gap-6">
      <ol className="flex gap-2 text-xs font-medium">
        {["Profile", "Comfort", "Photos", "Consent"].map((label, i) => (
          <li
            key={label}
            className={`rounded-full px-3 py-1 ${step === i + 1 ? "bg-brand-500 text-white" : step > i + 1 ? "bg-brand-100 text-brand-700" : "bg-neutral-100 text-muted"}`}
          >
            {i + 1}. {label}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <section className="card grid gap-4 p-6 sm:grid-cols-2">
          <Field label="Name shown to brands" className="sm:col-span-2">
            <input className="input" value={profile.displayName} onChange={(e) => set("displayName", e.target.value)} maxLength={60} />
          </Field>
          <Field label="Gender">
            <input className="input" value={profile.gender} onChange={(e) => set("gender", e.target.value)} placeholder="e.g. woman" />
          </Field>
          <Field label="Age range">
            <select className="input" value={profile.ageRange} onChange={(e) => set("ageRange", e.target.value)}>
              <option value="">Choose</option>
              {["18-24", "25-34", "35-44", "45-54", "55+"].map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </Field>
          <Field label="Body type" className="sm:col-span-2">
            <input className="input" value={profile.bodyType} onChange={(e) => set("bodyType", e.target.value)} placeholder="e.g. slim, athletic, curvy, plus-size" />
          </Field>
          <Field label="Short bio (optional)" className="sm:col-span-2">
            <textarea className="input min-h-24" value={profile.bio} onChange={(e) => set("bio", e.target.value)} maxLength={500} />
          </Field>
          <button type="button" className="btn-primary justify-self-start" disabled={!profileReady} onClick={() => setStep(2)}>
            Continue
          </button>
        </section>
      )}

      {step === 2 && (
        <section className="card flex flex-col gap-6 p-6">
          <div>
            <h2 className="font-semibold">What are you comfortable wearing?</h2>
            <p className="mt-1 text-sm text-muted">
              Brands never see you in anything outside these limits. Every garment is checked automatically before an image is made,
              and you can change this any time.
            </p>
          </div>
          <div className="grid gap-3">
            {COVERAGE_LEVELS.map((c) => (
              <label
                key={c}
                className={`flex cursor-pointer gap-3 rounded-xl p-4 ring-2 transition ${profile.maxCoverage === c ? "bg-brand-50 ring-brand-500" : "ring-line hover:ring-brand-200"}`}
              >
                <input type="radio" name="coverage" className="mt-1 accent-brand-500" checked={profile.maxCoverage === c} onChange={() => set("maxCoverage", c)} />
                <span>
                  <span className="block font-medium">{COVERAGE_LABELS[c].title}</span>
                  <span className="block text-sm text-muted">{COVERAGE_LABELS[c].body}</span>
                </span>
              </label>
            ))}
          </div>
          <div>
            <h3 className="text-sm font-semibold">Never show me in</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {GARMENT_KINDS.map((k) => (
                <label key={k} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="accent-brand-500" checked={profile.refusedKinds.includes(k)} onChange={() => toggleKind(k)} />
                  {GARMENT_KIND_LABELS[k]}
                </label>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" onClick={() => setStep(1)}>Back</button>
            <button type="button" className="btn-primary" disabled={!!busy} onClick={saveProfile}>{busy ?? "Save and continue"}</button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="card flex flex-col gap-6 p-6">
          <div>
            <h2 className="font-semibold">Your nine poses</h2>
            <p className="mt-1 text-sm text-muted">
              Plain, close-fitting clothes, a plain wall behind you, good daylight, whole body in frame. These are the photos brands&apos;
              garments are placed onto.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {POSES.map((p) => (
              <PhotoSlot key={p.key} label={p.label} hint={p.hint} file={files[p.key]} onFile={(f) => setFiles((x) => ({ ...x, [p.key]: f }))} />
            ))}
          </div>
          <div className="rounded-xl bg-brand-50 p-4">
            <h3 className="text-sm font-semibold">Live selfie</h3>
            <p className="mt-1 text-sm text-muted">Take a selfie now. We compare it with your photos to make sure they&apos;re really you.</p>
            <div className="mt-3 max-w-[180px]">
              <PhotoSlot label="Selfie" hint="Face the camera" capture file={files.selfie} onFile={(f) => setFiles((x) => ({ ...x, selfie: f }))} />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" onClick={() => setStep(2)}>Back</button>
            <button type="button" className="btn-primary" disabled={!photosReady} onClick={() => setStep(4)}>Continue</button>
          </div>
        </section>
      )}

      {step === 4 && (
        <section className="card flex flex-col gap-5 p-6">
          <h2 className="font-semibold">Your likeness licence</h2>
          <div className="max-h-64 overflow-y-auto rounded-xl border border-line bg-neutral-50 p-4 text-sm leading-relaxed text-muted">
            <p className="mb-2 font-medium text-ink">Summary (draft, to be finalised by a lawyer before launch)</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>NinePoses may create AI product photos of you wearing garments that brands upload, only within your comfort limits.</li>
              <li>Brands may use delivered images for selling and marketing those products for the licence period. They may not use them for anything else, such as political, adult or misleading content.</li>
              <li>Every image is marked as AI-generated.</li>
              <li>You earn a share of the price of every image a brand keeps, paid monthly.</li>
              <li>You can see every image made of you, and report any you&apos;re not comfortable with.</li>
              <li>You can pause or leave at any time. New images stop immediately and your photos are deleted; images already delivered keep their licence.</li>
            </ul>
          </div>
          <Check checked={confirm.adult} onChange={(v) => setConfirm((c) => ({ ...c, adult: v }))}>I am 18 or older.</Check>
          <Check checked={confirm.identity} onChange={(v) => setConfirm((c) => ({ ...c, identity: v }))}>I am the person in every photo I uploaded.</Check>
          <Check checked={confirm.licence} onChange={(v) => setConfirm((c) => ({ ...c, licence: v }))}>I have read and agree to the likeness licence.</Check>
          <Field label="Type your full name to sign">
            <input className="input" value={signedName} onChange={(e) => setSignedName(e.target.value)} maxLength={100} />
          </Field>
          {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" onClick={() => setStep(3)} disabled={!!busy}>Back</button>
            <button type="button" className="btn-primary" disabled={!consentReady || !!busy} onClick={submit}>{busy ?? "Sign and go live"}</button>
          </div>
        </section>
      )}

      {error && step !== 4 && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}

function Field({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`flex flex-col gap-1.5 text-sm font-medium ${className}`}>
      {label}
      {children}
    </label>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex items-center gap-3 text-sm">
      <input type="checkbox" className="size-4 accent-brand-500" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

function PhotoSlot({ label, hint, file, onFile, capture }: { label: string; hint: string; file?: File; onFile: (f: File) => void; capture?: boolean }) {
  const preview = file ? URL.createObjectURL(file) : null;
  return (
    <label className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-line bg-white transition hover:border-brand-200">
      <span className="grid aspect-[3/4] place-items-center bg-neutral-50">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt={label} className="h-full w-full object-cover" />
        ) : (
          <span className="text-2xl text-brand-400">+</span>
        )}
      </span>
      <span className="px-3 py-2">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture={capture ? "user" : undefined}
        className="sr-only"
        onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
      />
    </label>
  );
}

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}
