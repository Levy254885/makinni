// Pure order pricing. Only server-held product, zone and discount data is used.
export interface PProduct { id: string; name: string; price: number; published: boolean; availability: string; madeToOrder?: boolean; stockQuantity: number; categoryId?: string; images?: { url: string }[]; variants?: { id: string; colour?: string; finish?: string; size?: string; price?: number; stock?: number }[] }
export interface PZone { name: string; fee: number }
export interface PDiscount { type: 'percent' | 'fixed'; value: number; active: boolean; minSubtotal?: number; expiresAt?: number | null }
export interface LineInput { productId: string; variantId?: string; quantity: number }

export class UserError extends Error { status: number; constructor(message: string, status = 400) { super(message); this.status = status; } }

export function priceOrder(lines: LineInput[], products: Map<string, PProduct>, zone: PZone | null, discount: PDiscount | null, now = Date.now()) {
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > 40) throw new UserError('Your cart is empty or too large.');
  const wanted = new Map<string, number>();
  const items = lines.map((line) => {
    const p = products.get(line.productId);
    if (!p || !p.published) throw new UserError('A product in your cart is no longer available. Remove it and try again.');
    const quantity = line.quantity;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) throw new UserError(`Choose a quantity from 1 to 20 for ${p.name}.`);
    const variant = p.variants?.length ? p.variants.find((v) => v.id === line.variantId) : undefined;
    if (p.variants?.length && !variant) throw new UserError(`Choose an available option for ${p.name}.`);
    if (p.availability === 'out_of_stock') throw new UserError(`${p.name} is out of stock.`);
    if (!p.madeToOrder) {
      const key = `${p.id}:${variant?.stock != null ? variant.id : ''}`;
      const total = (wanted.get(key) ?? 0) + quantity;
      wanted.set(key, total);
      if (total > (variant?.stock ?? p.stockQuantity)) throw new UserError(`Not enough stock for ${p.name}.`);
    }
    const unitPrice = variant?.price || p.price;
    if (!Number.isInteger(unitPrice) || unitPrice <= 0) throw new UserError(`${p.name} has no valid price. Please contact us.`);
    return { productId: p.id, variantId: variant?.id ?? '', name: p.name, label: [variant?.colour, variant?.finish, variant?.size].filter(Boolean).join(' / '), image: p.images?.[0]?.url ?? '', unitPrice, quantity, categoryId: p.categoryId ?? '' };
  });
  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  let off = 0;
  if (discount) {
    if (!discount.active || (discount.expiresAt && discount.expiresAt < now)) throw new UserError('That discount code is not active.');
    if (subtotal < (discount.minSubtotal ?? 0)) throw new UserError('Your order does not meet the minimum for that code.');
    off = discount.type === 'percent' ? Math.round(subtotal * Math.min(100, Math.max(0, discount.value)) / 100) : Math.max(0, discount.value);
    off = Math.min(off, subtotal);
  }
  const deliveryFee = zone ? zone.fee : null; // null = to be agreed with the customer
  return { items, subtotal, discount: off, deliveryFee, total: subtotal - off + (deliveryFee ?? 0) };
}

export const normalisePhone = (raw: string) => {
  const d = String(raw ?? '').replace(/\D/g, '');
  const n = d.startsWith('254') ? d : d.startsWith('0') ? '254' + d.slice(1) : '254' + d;
  return /^254[17]\d{8}$/.test(n) ? n : null;
};
