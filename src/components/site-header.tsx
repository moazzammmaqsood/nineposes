import Link from "next/link";
import { Logo } from "./logo";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-white/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" aria-label="NinePoses home">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-8 text-sm text-muted md:flex">
          <Link href="/#how" className="hover:text-ink">How it works</Link>
          <Link href="/#models" className="hover:text-ink">For models</Link>
          <Link href="/#features" className="hover:text-ink">Features</Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/orders" className="btn hidden whitespace-nowrap text-muted hover:text-ink sm:inline-flex">My photoshoots</Link>
          <Link href="/orders/new" className="btn-primary whitespace-nowrap">Get started</Link>
        </div>
      </div>
    </header>
  );
}
