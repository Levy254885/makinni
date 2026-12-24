/** All money is an integer number of KES cents. */
export interface Img { url: string; publicId?: string; alt?: string }
export interface Variant { id: string; colour?: string; colourHex?: string; finish?: string; size?: string; price?: number; stock?: number }
export interface Spec { label: string; value: string }
export type Availability = 'in_stock' | 'made_to_order' | 'out_of_stock';

export interface Product {
  id: string; name: string; slug: string; sku: string;
  categoryId: string; categoryName: string;
  shortDescription: string; description: string;
  price: number; compareAtPrice?: number | null;
  images: Img[]; specifications: Spec[]; materials: string[];
  dimensions: string; finish: string; assembly: string; deliveryInfo: string;
  variants: Variant[];
  stockQuantity: number; availability: Availability; madeToOrder: boolean; productionTime: string;
  featured: boolean; bestSeller: boolean; published: boolean;
  seoTitle: string; seoDescription: string;
  createdAt: number; updatedAt: number;
}
export interface Category { id: string; name: string; slug: string; description: string; image?: Img | null; banner?: Img | null; parentId: string; order: number; published: boolean }

export interface CartLine { productId: string; variantId: string; quantity: number; name: string; slug: string; image: string; label: string; price: number }

export interface Customer { name: string; email: string; phone: string }
export interface Address { county: string; town: string; estate: string; street: string; instructions: string }

export const ORDER_STATUSES = ['pending','confirmed','processing','preparing','dispatched','delivered','cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = 'unpaid' | 'paid' | 'failed' | 'review';
export type PaymentMethod = 'paystack' | 'arrange';

export interface OrderItem { productId: string; variantId: string; name: string; label: string; image: string; unitPrice: number; quantity: number; categoryId: string }
export interface Order {
  orderId: string; orderNumber: string; customerId: string | null;
  customer: Customer; delivery: Address; items: OrderItem[];
  subtotal: number; deliveryFee: number | null; discount: number; total: number; currency: 'KES';
  paymentMethod: PaymentMethod; paymentStatus: PaymentStatus; transactionReference: string;
  orderStatus: OrderStatus; statusHistory: { status: OrderStatus; at: number }[];
  createdAt: number; updatedAt: number;
}
export interface Inquiry {
  id: string; reference: string; type: 'custom' | 'contact' | 'newsletter';
  name: string; phone: string; email: string; furnitureType?: string; dimensions?: string; material?: string; colour?: string; budget?: string;
  description?: string; referenceImage?: Img | null; status: 'new'|'contacted'|'quoted'|'accepted'|'rejected'; notes: string; createdAt: number;
}
export interface Zone { name: string; counties: string; fee: number; note: string }
export interface Settings {
  storeName: string; logoUrl: string; phone: string; email: string; whatsapp: string; location: string; hours: string;
  instagram: string; facebook: string; tiktok: string; announcement: string;
  zones: Zone[]; paystackEnabled: boolean; arrangeEnabled: boolean; seoTitle: string; seoDescription: string;
}
export interface Block { title: string; body: string; image: string; link: string }
export interface Content {
  heroHeading: string; heroText: string; heroImage: string; heroPrimary: string; heroPrimaryLink: string; heroSecondary: string;
  promo: Block; intro: Block; collection: Block; custom: Block;
  featuredProductIds: string[]; featuredCategoryIds: string[];
  why: Block[]; testimonials: { quote: string; name: string }[]; instagramGallery: Block[]; customGallery: Block[];
  about: Block[]; footerText: string;
  deliveryPolicy: string; returnsPolicy: string; privacyPolicy: string; termsPolicy: string;
}
export type Role = 'owner' | 'editor' | 'sales';
