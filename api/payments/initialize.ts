import { randomBytes } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { body, db, handle, json, rateLimit, text, UserError } from '../_lib/server.js';
import { paystack } from '../_lib/orders.js';

export const POST = handle(async (req) => {
  await rateLimit(req, 'pay', 10);
  const input = await body(req);
  const orderId = text(input.orderId, 64);
  if (!/^\w+$/.test(orderId)) throw new UserError('Invalid request.');
  const ref = db().doc(`orders/${orderId}`);
  const order = (await ref.get()).data();
  if (!order || order.accessToken !== input.token) throw new UserError('Order not found.', 404);
  if (order.paymentStatus === 'paid') throw new UserError('This order is already paid.');
  if (order.orderStatus === 'cancelled' || order.paymentMethod !== 'paystack') throw new UserError('This order cannot be paid online.');
  const site = process.env.SITE_URL;
  if (!process.env.PAYSTACK_SECRET_KEY || !site) throw new UserError('Online payment is not configured. Your order is saved as unpaid.', 503);
  const reference = `${order.orderNumber}-${randomBytes(4).toString('hex')}`;
  await ref.update({ paymentRefs: FieldValue.arrayUnion(reference) });
  // Total was calculated server-side when the order was created.
  const data = await paystack('/transaction/initialize', { method: 'POST', body: JSON.stringify({
    email: order.customer.email, amount: order.total, currency: 'KES', reference,
    channels: ['mobile_money', 'card'], callback_url: `${site}/order-success/${orderId}`, metadata: { orderId },
  }) });
  return json({ url: data.authorization_url });
});
