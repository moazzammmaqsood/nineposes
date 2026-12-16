"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type ShotOption = { id: string; label: string; imageUrl: string };
type Category = "auto" | "tops" | "bottoms" | "one-pieces";

export function NewOrderForm({ shots }: { shots: ShotOption[] }) {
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
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="mb-3 font-medium">1. Pick models</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {shots.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => toggle(s.id)}
              className={`overflow-hidden rounded-lg border-2 bg-white text-left ${selected.includes(s.id) ? "border-neutral-900" : "border-transparent"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.imageUrl} alt={s.label} className="aspect-[3/4] w-full object-cover" />
              <span className="block px-2 py-1 text-sm">{s.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-medium">2. Upload garment photos</h2>
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
          className="block"
        />
        <label className="mt-3 block text-sm">
          Garment type{" "}
          <select value={category} onChange={(e) => setCategory(e.target.value as Category)} className="ml-2 rounded border px-2 py-1">
            <option value="auto">Detect automatically</option>
            <option value="tops">Tops</option>
            <option value="bottoms">Bottoms</option>
            <option value="one-pieces">Dresses and one-pieces</option>
          </select>
        </label>
      </section>

      <section>
        <h2 className="mb-3 font-medium">3. Scene (optional)</h2>
        <input
          value={scenePrompt}
          onChange={(e) => setScenePrompt(e.target.value)}
          placeholder="Leave empty for a clean studio shot, or e.g. 'walking on a sunny city street'"
          className="w-full rounded border px-3 py-2"
          maxLength={500}
        />
      </section>

      {error && <p className="text-red-700">{error}</p>}
      <button
        type="button"
        disabled={!files.length || !selected.length || !!busy}
        onClick={submit}
        className="self-start rounded-md bg-neutral-900 px-5 py-3 text-white disabled:opacity-40"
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
