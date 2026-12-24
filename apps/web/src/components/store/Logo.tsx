/** The shop's logo: its uploaded picture, or its name next to three stacked toy blocks. */
export function Logo({ name, url, className = "" }: { name: string; url: string | null; className?: string }) {
  if (url) {
    return <img src={url} alt={name} className={`h-10 w-auto ${className}`} height={40} />;
  }
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 40 40" className="size-10 shrink-0" aria-hidden="true">
        <rect x="3" y="18" width="16" height="16" rx="4" fill="var(--c-primary)" />
        <rect x="21" y="18" width="16" height="16" rx="4" fill="var(--c-accent)" />
        <rect x="12" y="2" width="16" height="16" rx="4" fill="var(--c-pop)" />
        <circle cx="20" cy="10" r="2.6" fill="#fff" opacity=".9" />
        <circle cx="11" cy="26" r="2.6" fill="#fff" opacity=".9" />
        <circle cx="29" cy="26" r="2.6" fill="#fff" opacity=".9" />
      </svg>
      <span className="font-display text-xl font-extrabold leading-none tracking-tight text-ink sm:text-2xl">{name}</span>
    </span>
  );
}
