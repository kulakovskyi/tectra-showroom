import { HotspotSpec, ProductLook } from '@showroom-engine/core';

/** One pick of an option: its price on top of the product, and how it recolours the model. */
export interface OptionChoice {
  id: string;
  label: string;
  color?: string;
  price?: number;
  look?: ProductLook;
}

/** Something the buyer picks: colour swatches or a list of choices. */
export interface ProductOption {
  id: string;
  label: string;
  type: 'swatch' | 'choice';
  choices: OptionChoice[];
}

/** An add-on with its own price. */
export interface ProductExtra {
  id: string;
  label: string;
  price: number;
}

/** A titled paragraph on the product page. */
export interface ProductDetail {
  title: string;
  text: string;
}

/** A product of the store, as written in store.json. */
export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  compareAt?: number;
  model: string;
  short: string;
  description: string;
  badge?: string;
  rating?: number;
  reviews?: number;
  paymentLink?: string;
  look?: ProductLook;
  hotspots?: HotspotSpec[];
  options?: ProductOption[];
  extras?: ProductExtra[];
  details?: ProductDetail[];
  stage?: { backdrop?: [string, string]; podium?: string };
  size?: [number, number, number];
}

/** A feature with an icon. */
export interface FeatureItem {
  icon: string;
  title: string;
  text: string;
}

/** A quote from a customer. */
export interface Testimonial {
  quote: string;
  name: string;
  role?: string;
  rating?: number;
}

/** A question and its answer. */
export interface FaqItem {
  question: string;
  answer: string;
}

/** One block of the home page, in the order written. */
export type HomeBlock =
  | { type: 'featured'; title: string; text?: string; products: string[] }
  | { type: 'features'; title?: string; items: FeatureItem[] }
  | { type: 'story'; eyebrow?: string; title: string; text: string; product: string; cta?: { label: string; url: string } }
  | { type: 'testimonials'; title?: string; items: Testimonial[] }
  | { type: 'faq'; title?: string; items: FaqItem[] }
  | { type: 'newsletter'; title: string; text?: string; button: string; email: string }
  | { type: 'look'; eyebrow?: string; title: string; text?: string; items: LookPlacement[] };

/** A link on the link page. */
export interface LinkItem {
  label: string;
  url: string;
  icon?: string;
  note?: string;
}

/** How an order reaches the shop: an e-mail, a WhatsApp or Telegram message, all filled in for the buyer. */
export interface CheckoutConfig {
  channels: ('email' | 'whatsapp' | 'telegram')[];
  email?: string;
  whatsapp?: string;
  telegram?: string;
  note: string;
  deliveries: { id: string; label: string; price: number }[];
}

/** The whole store: brand, currency, checkout, pages and products. */
export interface StoreConfig {
  brand: {
    name: string;
    tagline: string;
    monogram: string;
    primary: string;
    surface: string;
    backdrop: [string, string];
    podium: string;
    footer: string;
  };
  currency: string;
  locale: string;
  checkout: CheckoutConfig;
  home: { hero: { product: string; eyebrow: string; title: string; text: string; cta: string }; blocks: HomeBlock[] };
  links: { name: string; bio: string; items: LinkItem[]; featured: string[] };
  products: Product[];
}

/** A line of the cart: a product with the picked choices, extras and quantity. */
export interface CartLine {
  key: string;
  productId: string;
  choices: Record<string, string>;
  extras: string[];
  quantity: number;
}

/** What the buyer tells the shop to place an order. */
export interface OrderContact {
  name: string;
  email: string;
  phone: string;
  address: string;
  delivery: string;
  note: string;
}

/** A way to send the order: the address to open and whether the text is copied first. */
export interface OrderLink {
  channel: 'email' | 'whatsapp' | 'telegram';
  url: string;
  copy: boolean;
}

/** A product placed in a composed room shot: where on the floor (metres), its turn (degrees) and its colours. */
export interface LookPlacement {
  product: string;
  at: [number, number];
  turn: number;
  choices?: Record<string, string>;
}
