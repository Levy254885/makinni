import { createHmac, timingSafeEqual } from 'node:crypto';
import { handle, json, UserError } from '../_lib/server.js';
import { applyPayment, paystack } from '../_lib/orders.js';

export const POST = handle(async (req) => {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new UserError('Not configured.', 503);
  const raw = await req.text();
  const expected = Buffer.from(createHmac('sha512', secret).update(raw).digest('hex'));
  const given = Buffer.from(req.headers.get('x-paystack-signature') ?? '');
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) throw new UserError('Bad signature.', 401);
  const event = JSON.parse(raw);
  // Re-verify with Paystack; applyPayment is idempotent.
  if (event.event === 'charge.success') await applyPayment(await paystack(`/transaction/verify/${encodeURIComponent(event.data.reference)}`));
  return json({ ok: true });
});
