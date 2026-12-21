export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-[15px] font-semibold tracking-tight text-ink">
      <span aria-hidden className="grid size-7 place-items-center rounded-lg bg-brand-500 text-white">
        <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M7 3.5 10 5l3-1.5 3.5 2.5-1.8 3-1.7-.8V16H7V8.2l-1.7.8-1.8-3z" strokeLinejoin="round" />
        </svg>
      </span>
      NinePoses
    </span>
  );
}
