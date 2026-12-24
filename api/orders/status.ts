import { body, db, handle, json, requireAdmin, text, UserError } from '../_lib/server.js';
import { stockChange } from '../_lib/orders.js';
import { sendEmail } from '../_lib/email.js';

const STATUSES = ['pending', 'confirmed', 'processing', 'preparing', 'dispatched', 'delivered', 'cancelled'];

export const POST = handle(async (req) => {
  const admin = await requireAdmin(req, ['owner', 'sales']);
  const input = await body(req);
  const status = text(input.status, 20), orderId = text(input.orderId, 64);
  const markPaid = input.markPaid === true;
  if (!/^\w+$/.test(orderId) || !STATUSES.includes(status)) throw new UserError('Invalid status.');
  const ref = db().doc(`orders/${orderId}`);
  const { order, changed } = await db().runTransaction(async (t) => {
    const order = (await t.get(ref)).data();
    if (!order) throw new UserError('Order not found.', 404);
    const cancel = status === 'cancelled';
    const commit = !order.stockCommitted && !cancel && (status !== 'pending' || markPaid);
    const restore = order.stockCommitted && cancel;
    const apply = commit || restore ? await stockChange(t, order.items, restore ? 1 : -1) : null;
    const changed = order.orderStatus !== status;
    const now = Date.now();
    apply?.();
    t.update(ref, {
      orderStatus: status, updatedAt: now, stockCommitted: commit ? true : restore ? false : order.stockCommitted,
      ...(changed ? { statusHistory: [...order.statusHistory, { status, at: now }] } : {}),
      // Manual payments (cash, bank, till) are recorded by staff; audit logged below.
      ...(markPaid && order.paymentStatus !== 'paid' ? { paymentStatus: 'paid', transactionReference: `manual:${text(input.reference, 80)}` } : {}),
    });
    t.create(db().collection('auditLogs').doc(), { actor: admin.uid, email: admin.email ?? '', action: `order ${order.orderNumber}: ${status}${markPaid ? ', marked paid' : ''}`, at: now });
    return { order, changed };
  });
  if (changed) await sendEmail(order.customer.email, `Order ${order.orderNumber} update`, [`Your order status is now: ${status}.`]);
  return json({ ok: true });
});
