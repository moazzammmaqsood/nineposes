import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-6 py-24">
      <h1 className="text-4xl font-semibold tracking-tight">Studio photoshoots from a phone photo</h1>
      <p className="text-lg text-neutral-600">
        Upload simple pictures of your garments. We return professional on-model photos, worn by the same
        consistent AI models across your whole catalogue.
      </p>
      <div className="flex gap-3">
        <Link href="/orders/new" className="rounded-md bg-neutral-900 px-5 py-3 text-white">
          Start a photoshoot
        </Link>
        <Link href="/orders" className="rounded-md border border-neutral-300 px-5 py-3">
          My orders
        </Link>
      </div>
    </main>
  );
}
