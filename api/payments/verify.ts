import { handle, json, rateLimit, UserError } from '../_lib/server.js';
import { applyPayment, paystack } from '../_lib/orders.js';

export const GET = handle(async (req) => {
  await rateLimit(req, 'verify', 30);
  const reference = new URL(req.url).searchParams.get('reference') ?? '';
  if (!/^[\w-]{6,80}$/.test(reference)) throw new UserError('Invalid reference.');
  const data = await paystack(`/transaction/verify/${reference}`);
  return json({ paymentStatus: await applyPayment(data) });
});
