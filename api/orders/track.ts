import { body, currentUser, db, handle, json, rateLimit, text, UserError } from '../_lib/server.js';
import { normalisePhone } from '../_lib/pricing.js';

/** Access by secret token, owning account, or order number plus phone. */
export const POST = handle(async (req) => {
  await rateLimit(req, 'track', 30);
  const input = await body(req);
  const orders = db().collection('orders');
  const number = text(input.orderNumber, 20).toUpperCase();
  const snap = input.orderId && /^\w{1,64}$/.test(input.orderId)
    ? await orders.doc(input.orderId).get()
    : (await orders.where('orderNumber', '==', number).limit(1).get()).docs[0];
  const order = snap?.data();
  const user = await currentUser(req);
  const byToken = Boolean(order && input.token && input.token === order.accessToken);
  const byOwner = Boolean(order && user && order.customerId === user.uid);
  const byPhone = Boolean(order && normalisePhone(input.phone) === order.customer.phone);
  if (!order || !(byToken || byOwner || byPhone)) throw new UserError('We could not find an order with those details.', 404);
  const base = {
    orderNumber: order.orderNumber, orderStatus: order.orderStatus, paymentStatus: order.paymentStatus,
    statusHistory: order.statusHistory, createdAt: order.createdAt,
  };
  // A phone match alone shows progress only, never address or contact details.
  if (!byToken && !byOwner) return json(base);
  const { accessToken, paymentRefs, stockCommitted, ...safe } = order;
  return json(safe);
});
