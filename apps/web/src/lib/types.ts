import type { Locale, LocalizedText, ThemePreset } from "@toyverse/shared";

/** Shapes returned by the API (apps/api), as the storefront uses them. */

export interface Picture {
  id: string;
  url: string;
  width: number | null;
  height: number | null;
  blur: string | null;
  alt: string;
  sources: { format: string; width: number; url: string }[];
}

export interface ToyRef {
  id: string;
  variant: string | null;
}

export interface ProductCard {
  id: string;
  slug: string;
  name: string;
  short: string;
  category: { slug: string; name: string; scene: string } | null;
  brand: { slug: string; name: string } | null;
  priceMinor: number;
  compareAtMinor: number | null;
  priceFrom: boolean;
  inStock: boolean;
  fewLeft: number | null;
  age: { min: number; max: number | null; label: string };
  image: Picture | null;
  hoverImage: Picture | null;
  toy: ToyRef | null;
  hasModel: boolean;
  rating: { avg: number; count: number } | null;
  badges: string[];
  defaultVariantId: string | null;
  singleVariant: boolean;
  swatches: { id: string; color: string | null; name: string; toyVariant: string | null }[];
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  scene: string;
  iconToy: string | null;
  /** The icon toy with a colour, for its poster picture. */
  icon: ToyRef | null;
  color: string | null;
  image: Picture | null;
  parent?: string | null;
  count?: number;
  children?: { slug: string; name: string; iconToy: string | null; icon: ToyRef | null }[];
  seo?: { title: string; description: string };
}

export interface Bundle {
  id: string;
  slug: string;
  name: string;
  description: string;
  priceMinor: number;
  worthMinor: number;
  savingMinor: number;
  image: Picture | null;
  inStock: boolean;
  items: { quantity: number; slug: string; name: string; toy: ToyRef | null }[];
}

export type HomeSection =
  | { type: "hero" | "giftFinder" | "playground" | "story" | "trust" | "newsletter"; title: string; subtitle: string }
  | { type: "featured" | "newArrivals" | "bestSellers"; title: string; subtitle: string; products: ProductCard[] }
  | { type: "categories"; title: string; subtitle: string; categories: Category[] }
  | { type: "bundles"; title: string; subtitle: string; bundles: Bundle[] };

export interface Experiences {
  hero3d: boolean;
  categoryScenes: boolean;
  playground: boolean;
  productViewer: boolean;
  giftOpening: boolean;
  particles: boolean;
  effects: boolean;
  maxQuality: "off" | "low" | "medium" | "high" | "ultra";
}

export interface PublicSettings {
  store: {
    name: LocalizedText;
    tagline: LocalizedText;
    legalName: string;
    companyNumber: string;
    email: string;
    phone: string;
    whatsapp: string;
    address: { street?: string; building?: string; city?: string; zip?: string };
    city: LocalizedText;
    hours: LocalizedText;
    latitude: number | null;
    longitude: number | null;
    instagram: string;
    facebook: string;
    demoBanner: boolean;
  };
  theme: { preset: string; primary: string; accent: string; background: string; ink: string; logoMediaId: string; fontDisplay: string; radius: string };
  experiences: Experiences;
  seo: { title: LocalizedText; description: LocalizedText };
  resolvedTheme: ThemePreset;
  logoUrl: string | null;
  checkout: { delivery: boolean; pickup: boolean; cashOnDelivery: boolean; whatsappOrdering: boolean; returnDays: number; giftWrap: boolean };
}

export interface Listing {
  total: number;
  page: number;
  pageSize: number;
  pages: number;
  sort: string;
  relaxed: boolean;
  understood: { kind: string; label: string }[];
  products: ProductCard[];
  facets: { interests: { key: string; label?: string; count: number }[]; brands: { slug: string; name: string; count: number }[]; price: { min: number; max: number } | null };
}

export interface ProductVariant {
  id: string;
  sku: string;
  name: string;
  options: { color?: string } | null;
  toyVariant: string | null;
  priceMinor: number;
  compareAtMinor: number | null;
  inStock: boolean;
  fewLeft: number | null;
  modelUrl: string | null;
  isDefault: boolean;
}

export interface Labelled {
  key: string;
  label: string;
}

export interface ProductDetail extends ProductCard {
  description: string;
  breadcrumbs: { slug: string; name: string }[];
  interests: Labelled[];
  skills: Labelled[];
  occasions: Labelled[];
  materials: Labelled[];
  safety: Labelled[];
  settingOfUse: string | null;
  dimensions: { widthCm: number | null; heightCm: number | null; depthCm: number | null } | null;
  weightGrams: number | null;
  pieces: number | null;
  giftWrap: { priceMinor: number } | null;
  returnDays: number;
  media: (Picture & { variantId: string | null })[];
  model: {
    kind: "library" | "upload" | null;
    toyId: string | null;
    url: string | null;
    meta: { sizeM?: [number, number, number]; parts?: string[] } | null;
    ar: boolean;
    autoRotate: boolean;
    background: string | null;
    hotspots: { part: string; label: string }[];
  };
  variants: ProductVariant[];
  reviews: { avg: number | null; count: number; histogram: { rating: number; count: number }[]; items: { id: string; name: string; rating: number; title: string | null; body: string; verified: boolean; createdAt: string }[] };
  related: ProductCard[];
  accessories: ProductCard[];
  boughtTogether: ProductCard[];
  seo: { title: string; description: string };
  updatedAt: string;
}

export interface CartLine {
  key: string;
  kind: "variant" | "bundle";
  variantId: string | null;
  bundleId: string | null;
  productId: string | null;
  slug: string;
  sku: string | null;
  name: string;
  variantName: string | null;
  unitMinor: number;
  compareAtMinor: number | null;
  quantity: number;
  available: number;
  totalMinor: number;
  image: Picture | null;
  toy: ToyRef | null;
  issue: "unavailable" | "out_of_stock" | "reduced" | null;
}

export interface Totals {
  itemCount: number;
  subtotalMinor: number;
  discountMinor: number;
  deliveryMinor: number;
  codFeeMinor: number;
  giftWrapMinor: number;
  giftCardMinor: number;
  totalMinor: number;
  vatMinor: number;
  freeDelivery: boolean;
  coupon: { code: string; applied: boolean; reason?: string } | null;
}

export interface Cart {
  lines: CartLine[];
  totals: Totals;
  coupon: { code: string; applied: boolean; reason?: string } | null;
  count: number;
  minOrderMinor: number;
  canCheckout: boolean;
}

export type PaymentMethod = "ONLINE" | "COD" | "WHATSAPP" | "IN_STORE";

export interface Quote {
  totals: Totals;
  coupon: Cart["coupon"];
  lines: Pick<CartLine, "key" | "name" | "variantName" | "quantity" | "available" | "unitMinor" | "totalMinor" | "issue" | "toy" | "image">[];
  delivery: { zone: string; feeMinor: number; freeOverMinor: number | null; etaDaysMin: number; etaDaysMax: number } | null;
  giftCard: { balanceMinor: number; usedMinor: number } | null;
  methods: PaymentMethod[];
  providers: { code: string; name: string }[];
  giftWrap: { priceMinor: number } | null;
  guestCheckout: boolean;
  issues: string[];
}

export interface DeliveryOptions {
  zones: { id: string; name: string; cities: string[]; anywhere: boolean; feeMinor: number; freeOverMinor: number | null; etaDaysMin: number; etaDaysMax: number; codAllowed: boolean }[];
  pickups: { id: string; name: string; address: string; hours: string; phone: string | null; mapUrl: string | null }[];
}

export interface PlacedOrder {
  number: string;
  key: string;
  status: string;
  totalMinor: number;
  next: { kind: "redirect"; url: string } | { kind: "post"; url: string; fields: Record<string, string> } | { kind: "whatsapp"; url: string } | { kind: "done" };
}

export interface OrderView {
  number: string;
  status: string;
  statusLabel: string;
  createdAt: string;
  fulfilment: "DELIVERY" | "PICKUP";
  paymentMethod: PaymentMethod;
  paymentLabel: string;
  canPay: boolean;
  expiresAt: string | null;
  name: string;
  phone: string;
  address: { city?: string; street?: string; building?: string; apartment?: string } | null;
  pickup: { name: string; address: string; hours: string; phone: string | null; mapUrl: string | null } | null;
  eta: { min: number; max: number } | null;
  courier: string | null;
  trackingCode: string | null;
  giftWrap: boolean;
  giftMessage: string | null;
  items: { sku: string | null; name: string; variant: string; quantity: number; unitMinor: number; totalMinor: number; discountMinor: number; toy: ToyRef | null; image: string | null }[];
  totals: { subtotalMinor: number; discountMinor: number; deliveryMinor: number; codFeeMinor: number; giftWrapMinor: number; giftCardMinor: number; totalMinor: number; vatMinor: number; vatPercent: number };
  couponCode: string | null;
  timeline: { status: string; label: string; at: string | null; done: boolean }[];
  events: { status: string | null; label: string | null; note: string | null; at: string }[];
  invoices: { number: string; kind: string; issuedAt: string }[];
}

export interface MyOrder {
  number: string;
  status: string;
  statusLabel: string;
  createdAt: string;
  totalMinor: number;
  fulfilment: string;
  items: { name: string; quantity: number; toy: ToyRef | null }[];
}

export interface GiftResult {
  product: ProductCard;
  score: number;
  match: number;
  reasons: string[];
}

export interface Account {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  locale: Locale;
  marketingOptIn: boolean;
  addresses: { id: string; label: string | null; city: string; street: string; building: string; apartment: string | null; notes: string | null; isDefault: boolean }[];
}
