/** Placeholder art until real roster photos exist. Pure SVG, no external assets. */

export function GarmentFlat({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      <path
        d="M42 22 60 30l18-8 22 14-9 16-11-5v51H40V47l-11 5-9-16z"
        fill="#e11d7a"
        stroke="#a50d58"
        strokeWidth="2"
        strokeLinejoin="round"
        transform="rotate(-6 60 60)"
      />
      <path d="M52 27c2 5 14 5 16 0" fill="none" stroke="#a50d58" strokeWidth="2" transform="rotate(-6 60 60)" />
    </svg>
  );
}

export function ModelFigure({ tone = "#c9a58a", hair = "#2b211c", className = "" }: { tone?: string; hair?: string; className?: string }) {
  return (
    <svg viewBox="0 0 120 200" className={className} aria-hidden>
      <ellipse cx="60" cy="40" rx="17" ry="20" fill={tone} />
      <path d="M43 38c0-16 8-24 17-24s17 8 17 24c-4-8-10-11-17-11s-13 3-17 11z" fill={hair} />
      <rect x="53" y="56" width="14" height="10" fill={tone} />
      <path d="M32 72c6-8 16-10 28-10s22 2 28 10l6 52H26z" fill="#e11d7a" />
      <path d="M52 64c3 5 13 5 16 0" fill="none" stroke="#a50d58" strokeWidth="2" />
      <path d="M26 124h68l-4 70H72l-12-50-12 50H30z" fill="#1f2230" />
      <path d="M32 74 22 118h9l7-30M88 74l10 44h-9l-7-30" fill={tone} />
    </svg>
  );
}
