/** Small line icons (24×24, currentColor). Decorative unless given a title. */
type P = { className?: string; title?: string };
const base = (path: React.ReactNode, { className = "size-5", title }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : true} role={title ? "img" : undefined}>
    {title && <title>{title}</title>}
    {path}
  </svg>
);
export const SearchIcon = (p: P) => base(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>, p);
export const CartIcon = (p: P) => base(<><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2" /><circle cx="10" cy="20.5" r="1.3" /><circle cx="17" cy="20.5" r="1.3" /></>, p);
export const HeartIcon = ({ filled, ...p }: P & { filled?: boolean }) =>
  base(<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z" fill={filled ? "currentColor" : "none"} />, p);
export const UserIcon = (p: P) => base(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>, p);
export const MenuIcon = (p: P) => base(<path d="M4 7h16M4 12h16M4 17h16" />, p);
export const CloseIcon = (p: P) => base(<path d="M6 6l12 12M18 6 6 18" />, p);
export const ChevronIcon = (p: P) => base(<path d="m9 6 6 6-6 6" />, { className: `${p.className ?? "size-4"} rtl:-scale-x-100` });
export const GiftIcon = (p: P) => base(<><rect x="3.5" y="9" width="17" height="11" rx="2" /><path d="M2.5 9h19v-3h-19zM12 6v14M12 6c-1.5-3-5.5-3.5-5.5-.8C6.5 6.5 9 6 12 6Zm0 0c1.5-3 5.5-3.5 5.5-.8 0 1.3-2.5.8-5.5.8Z" /></>, p);
export const TruckIcon = (p: P) => base(<><path d="M2.5 6h11v10h-11zM13.5 9.5h4l3 3.2V16h-7" /><circle cx="6.5" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></>, p);
export const StoreIcon = (p: P) => base(<><path d="M4 9.5V20h16V9.5" /><path d="M3 9.5 5 4h14l2 5.5a2.6 2.6 0 0 1-4.5 1.6 2.6 2.6 0 0 1-4.5 0 2.6 2.6 0 0 1-4.5 0A2.6 2.6 0 0 1 3 9.5Z" /><path d="M10 20v-5h4v5" /></>, p);
export const CashIcon = (p: P) => base(<><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.8" /><path d="M6 9.5v5M18 9.5v5" /></>, p);
export const ReturnIcon = (p: P) => base(<><path d="M4 9h11a5 5 0 0 1 0 10H8" /><path d="m8 5-4 4 4 4" /></>, p);
export const CubeIcon = (p: P) => base(<><path d="m12 2.8 8 4.5v9.4l-8 4.5-8-4.5V7.3z" /><path d="m4 7.3 8 4.5 8-4.5M12 11.8v9.4" /></>, p);
export const PhoneIcon = (p: P) => base(<path d="M5 3.5h3.2l1.6 4.2-2 1.3a11 11 0 0 0 5.2 5.2l1.3-2 4.2 1.6V17A2.5 2.5 0 0 1 16 19.5 13.5 13.5 0 0 1 2.5 6 2.5 2.5 0 0 1 5 3.5Z" />, p);
export const WhatsappIcon = (p: P) => base(<><path d="M4 20.5 5.3 16A8.5 8.5 0 1 1 8.4 19z" /><path d="M9 8.5c0 3.5 2.6 6.5 6.3 6.6l.9-1.6-1.9-1-1 .9a4.4 4.4 0 0 1-2.4-2.4l.9-1-1-1.9z" /></>, p);
export const SparkIcon = (p: P) => base(<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />, p);
export const CheckIcon = (p: P) => base(<path d="m5 12.5 4.5 4.5L19 7.5" />, p);
export const PlayIcon = (p: P) => base(<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />, p);
