import { randomBytes } from 'node:crypto';
import { body, currentUser, db, handle, isEmail, json, rateLimit, sha, text, UserError } from '../_lib/server.js';
import { normalisePhone, priceOrder, type LineInput, type PProduct } from '../_lib/pricing.js';
import { kes, notifyAdmin, sendEmail } from '../_lib/email.js';

export const POST = handle(async (req) => {
  const input = await body(req);
  await rateLimit(req, input.quote ? 'quote' : 'order', input.quote ? 120 : 8);
  const store = db();
  const lines: LineInput[] = Array.isArray(input.lines) ? input.lines.slice(0, 41) : [];
  const ids = [...new Set(lines.map((l) => String(l?.productId ?? '')))].filter((id) => /^[\w-]{1,128}$/.test(id));
  const code = text(input.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const [settings, discount, ...docs] = await Promise.all([
    store.doc('storeSettings/public').get(),
    code ? store.doc(`discounts/${code}`).get() : null,
    ...ids.map((id) => store.doc(`products/${id}`).get()),
  ]);
  if (code && !discount?.exists) throw new UserError('That discount code is not valid.');
  const products = new Map(docs.filter((d) => d.exists).map((d) => [d.id, { ...d.data(), id: d.id } as PProduct]));
  const zones: any[] = settings.get('zones') ?? [];
  const zone = zones.find((z) => z.name === input.zone) ?? null;
  const totals = priceOrder(lines, products, zone, discount ? (discount.data() as any) : null);
  if (input.quote) return json(totals);

  const c = input.customer ?? {}, a = input.delivery ?? {};
  const customer = { name: text(c.name, 100), email: text(c.email, 150).toLowerCase(), phone: normalisePhone(c.phone) };
  const delivery = { county: text(a.county, 60), town: text(a.town, 80), estate: text(a.estate, 100), street: text(a.street, 150), instructions: text(a.instructions, 500), zone: zone?.name ?? '' };
  if (!customer.name || !isEmail(customer.email) || !customer.phone) throw new UserError('Check your name, email and Kenyan phone number.');
  if (!delivery.county || !delivery.town || !delivery.street) throw new UserError('Add your county, town and street or building.');
  if (zones.length && !zone && input.zone !== 'arrange') throw new UserError('Choose a delivery option.');
  const method = input.paymentMethod === 'paystack' ? 'paystack' : 'arrange';
  if (method === 'paystack') {
    if (!settings.get('paystackEnabled') || !process.env.PAYSTACK_SECRET_KEY) throw new UserError('Online payment is not available yet.');
    if (totals.deliveryFee === null) throw new UserError('Online payment needs a delivery zone with a set fee.');
  } else if (settings.get('arrangeEnabled') === false) throw new UserError('Choose another payment method.');

  const key = text(input.idempotencyKey, 100);
  if (key.length < 16) throw new UserError('Invalid request.');
  const user = await currentUser(req);
  const ref = store.doc(`orders/${sha(key).slice(0, 24)}`);
  const result = await store.runTransaction(async (t) => {
    const existing = await t.get(ref);
    if (existing.exists) return { order: existing.data()!, created: false };
    const now = Date.now();
    const order = {
      ...totals, orderId: ref.id, orderNumber: `MK-${randomBytes(4).toString('hex').toUpperCase()}`,
      accessToken: randomBytes(24).toString('hex'), customerId: user?.uid ?? null,
      customer, delivery, currency: 'KES', discountCode: code, paymentMethod: method, paymentStatus: 'unpaid',
      transactionReference: '', paymentRefs: [], stockCommitted: false, orderStatus: 'pending',
      statusHistory: [{ status: 'pending', at: now }], createdAt: now, updatedAt: now,
    };
    t.create(ref, order);
    return { order, created: true };
  });
  const o: any = result.order;
  if (result.created) {
    const lines2 = [`Order ${o.orderNumber}`, ...o.items.map((i: any) => `${i.quantity} x ${i.name} ${i.label}`), `Total: ${kes(o.total)}${o.deliveryFee === null ? ' plus delivery, to be agreed' : ''}`];
    await Promise.all([
      sendEmail(o.customer.email, `We received your order ${o.orderNumber}`, [...lines2, 'Payment is not confirmed until it has been verified.']),
      notifyAdmin(`New order ${o.orderNumber}`, [...lines2, `${o.customer.name}, +${o.customer.phone}`]),
    ]);
  }
  return json({ orderId: o.orderId, token: o.accessToken });
});
