"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type ShotOption = { id: string; pose: string; order: number; imageUrl: string };
export type ModelOption = { id: string; name: string; details: string; comfort: string; price: number; shots: ShotOption[] };
type Category = "auto" | "tops" | "bottoms" | "one-pieces";

export function NewOrderForm({ models, credits: balance }: { models: ModelOption[]; credits: number }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [category, setCategory] = useState<Category>("auto");
  const [scenePrompt, setScenePrompt] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const credits = files.length * selected.length;

  async function submit() {
    setError(null);
    try {
      setBusy("Creating order");
      const created = await postJson("/api/orders", { modelShotIds: selected, scenePrompt: scenePrompt || undefined });
      const orderId: string = created.order.id;

      setBusy("Uploading photos");
      const { uploads } = await postJson("/api/uploads", {
        orderId,
        files: files.map((f) => ({ contentType: f.type, size: f.size })),
      });
      await Promise.all(
        uploads.map(async (u: { url: string }, i: number) => {
          const res = await fetch(u.url, { method: "PUT", body: files[i], headers: { "Content-Type": files[i].type } });
          if (!res.ok) throw new Error(`Upload failed for ${files[i].name}`);
        }),
      );

      setBusy("Starting photoshoot");
      await postJson(`/api/orders/${orderId}/submit`, {
        garments: uploads.map((u: { key: string }) => ({ key: u.key, category })),
      });
      router.push(`/orders/${orderId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="card p-6">
        <h2 className="mb-4 flex items-center gap-3 font-semibold"><Step n={1} /> Pick models and poses</h2>
        <div className="flex flex-col gap-6">
          {models.map((m) => (
            <div key={m.id}>
              <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-medium">{m.name}</span>
                <span className="text-sm text-muted">{m.details}</span>
                <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">{m.comfort}</span>
                <span className="ml-auto text-sm text-muted">{m.price} credits per image</span>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-9">
                {m.shots.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggle(s.id)}
                    className={`overflow-hidden rounded-lg bg-white text-left ring-2 transition ${selected.includes(s.id) ? "ring-brand-500" : "ring-line hover:ring-brand-200"}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={s.imageUrl} alt={`${m.name}, ${s.pose}`} className="aspect-[3/4] w-full object-cover" />
                    <span className="block truncate px-1.5 py-1 text-[11px]">{s.pose}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-6">
        <h2 className="mb-4 flex items-center gap-3 font-semibold"><Step n={2} /> Upload garment photos</h2>
        <label className="grid cursor-pointer place-items-center rounded-xl border-2 border-dashed border-brand-200 bg-brand-50/40 px-6 py-10 text-center transition hover:bg-brand-50">
          <span className="font-medium text-brand-700">{files.length ? `${files.length} photo${files.length > 1 ? "s" : ""} selected` : "Choose photos"}</span>
          <span className="mt-1 text-xs text-muted">JPG, PNG or WebP, up to 20 MB each</span>
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            className="sr-only"
          />
        </label>
        <label className="mt-4 flex items-center gap-3 text-sm">
          Garment type
          <select value={category} onChange={(e) => setCategory(e.target.value as Category)} className="input w-auto py-2">
            <option value="auto">Detect automatically</option>
            <option value="tops">Tops</option>
            <option value="bottoms">Bottoms</option>
            <option value="one-pieces">Dresses and one-pieces</option>
          </select>
        </label>
      </section>

      <section className="card p-6">
        <h2 className="mb-4 flex items-center gap-3 font-semibold"><Step n={3} /> Scene <span className="text-sm font-normal text-muted">(optional)</span></h2>
        <input
          value={scenePrompt}
          onChange={(e) => setScenePrompt(e.target.value)}
          placeholder="Leave empty for a clean studio shot, or e.g. 'walking on a sunny city street'"
          className="input"
          maxLength={500}
        />
      </section>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <p className={`text-sm ${credits > balance ? "text-red-700" : "text-muted"}`}>
        You have {balance} credit{balance === 1 ? "" : "s"}.
        {credits > balance && " This photoshoot needs more. Pick fewer poses or garments, or contact us for credits."}
      </p>
      <button
        type="button"
        disabled={!files.length || !selected.length || !!busy || credits > balance}
        onClick={submit}
        className="btn-primary self-start px-6 py-3 text-base"
      >
        {busy ?? `Start photoshoot (${credits} credits)`}
      </button>
    </div>
  );
}

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}

function Step({ n }: { n: number }) {
  return <span className="grid size-7 place-items-center rounded-full bg-brand-500 text-xs font-semibold text-white">{n}</span>;
}
