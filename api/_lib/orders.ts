import type { Transaction, DocumentReference } from 'firebase-admin/firestore';
import { db } from './server.js';

/** Returns a function that applies stock changes. Call it only after every read in the transaction. */
export async function stockChange(t: Transaction, items: any[], direction: 1 | -1) {
  const ids = [...new Set<string>(items.map((i) => i.productId))];
  const refs: DocumentReference[] = ids.map((id) => db().doc(`products/${id}`));
  const snaps = await Promise.all(refs.map((r) => t.get(r)));
  return () => snaps.forEach((snap, n) => {
    const p = snap.data();
    if (!p || p.madeToOrder) return;
    let quantity: number = p.stockQuantity ?? 0;
    const variants = (p.variants ?? []).map((v: any) => ({ ...v }));
    for (const item of items.filter((i) => i.productId === ids[n])) {
      const v = variants.find((x: any) => x.id === item.variantId && x.stock != null);
      if (v) v.stock = Math.max(0, v.stock + direction * item.quantity);
      else quantity = Math.max(0, quantity + direction * item.quantity);
    }
    t.update(refs[n], { variants, stockQuantity: quantity });
  });
}

/** Applies a Paystack verification result exactly once. */
export async function applyPayment(data: any): Promise<'paid' | 'unpaid' | 'failed' | 'review'> {
  const orderId = data?.metadata?.orderId;
  if (!orderId || typeof orderId !== 'string') return 'unpaid';
  const ref = db().doc(`orders/${orderId}`);
  return db().runTransaction(async (t) => {
    const order = (await t.get(ref)).data();
    if (!order || !order.paymentRefs?.includes(data.reference)) return 'unpaid';
    if (order.paymentStatus === 'paid') return 'paid';
    if (data.status !== 'success') return data.status === 'failed' ? 'failed' : 'unpaid';
    const valid = data.currency === 'KES' && data.amount === order.total && order.orderStatus !== 'cancelled';
    const apply = valid && !order.stockCommitted ? await stockChange(t, order.items, -1) : null;
    apply?.();
    t.update(ref, {
      paymentStatus: valid ? 'paid' : 'review', transactionReference: data.reference, updatedAt: Date.now(),
      ...(valid ? { stockCommitted: true } : {}),
    });
    return valid ? 'paid' : 'review';
  });
}
export async function paystack(path: string, init?: RequestInit) {
  const res = await fetch(`https://api.paystack.co${path}`, {
    ...init, headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, 'Content-Type': 'application/json' },
  });
  const out: any = await res.json();
  if (!res.ok || !out.status) throw new Error(`Paystack: ${out.message}`);
  return out.data;
}
