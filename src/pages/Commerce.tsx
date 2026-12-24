import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useApp } from '../context/app';
import { api, date, img, kes, useAsync, useSeo } from '../lib/utils';
import { CartLines, ProductGrid } from '../components/shop';
import { CartWhatsApp, WhatsApp } from '../components/whatsapp';
import { COUNTIES } from '../lib/counties';
import { Empty, ErrorState, Field, Skeleton } from '../components/ui';
import { ORDER_STATUSES, type Order, type OrderItem } from '../types';

interface Totals { subtotal: number; discount: number; deliveryFee: number | null; total: number }
const session = {
  get: (k: string) => { try { return sessionStorage.getItem(k) || localStorage.getItem(k) || ''; } catch { return ''; } },
  set: (k: string, v: string) => { try { sessionStorage.setItem(k, v); localStorage.setItem(k, v); } catch { /* blocked */ } },
};

/** Totals always come from the server, using current product prices. */
function useQuote(zone: string, code: string) {
  const { cart } = useApp();
  const lines = cart.map(({ productId, variantId, quantity }) => ({ productId, variantId, quantity }));
  return useAsync(async () => lines.length ? api<Totals>('/api/orders/create', { quote: true, lines, zone, code }) : undefined, [JSON.stringify(lines), zone, code]);
}
export const Summary = ({ t }: { t: Totals }) => (
  <dl className="space-y-2">
    <div className="flex justify-between"><dt>Subtotal</dt><dd>{kes(t.subtotal)}</dd></div>
    {t.discount > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>−{kes(t.discount)}</dd></div>}
    <div className="flex justify-between"><dt>Delivery</dt><dd>{t.deliveryFee === null ? 'To be agreed' : kes(t.deliveryFee)}</dd></div>
    <div className="flex justify-between font-semibold text-lg border-t border-sand pt-2"><dt>Total</dt><dd>{kes(t.total)}{t.deliveryFee === null && ' + delivery'}</dd></div>
  </dl>
);
const Items = ({ items }: { items: OrderItem[] }) => (
  <ul className="divide-y divide-sand">{items.map((i) => <li key={i.productId + i.variantId} className="flex gap-3 py-3">{i.image && <img src={img(i.image, 160)} alt="" className="size-14 object-cover" />}<div className="flex-1"><p className="font-medium">{i.name}</p><p className="text-sm text-muted">{i.label} × {i.quantity}</p></div><p>{kes(i.unitPrice * i.quantity)}</p></li>)}</ul>
);

function CodeAndZone({ zone, setZone, code, setCode }: { zone: string; setZone: (v: string) => void; code: string; setCode: (v: string) => void }) {
  const { settings } = useApp();
  const [draft, setDraft] = useState(code);
  return <div className="space-y-3">
    {settings.zones.length > 0 && <Field label="Delivery option" as="select" value={zone} onChange={(e) => setZone((e.target as unknown as HTMLSelectElement).value)}>
      <option value="">Choose…</option>
      {settings.zones.map((z) => <option key={z.name} value={z.name}>{z.name} – {kes(z.fee)}</option>)}
      <option value="arrange">Arrange delivery with us</option>
    </Field>}
    <div className="flex gap-2 items-end"><div className="flex-1"><Field label="Discount code" value={draft} onChange={(e) => setDraft(e.target.value)} /></div><button type="button" className="btn btn-line" onClick={() => setCode(draft.trim().toUpperCase())}>Apply</button></div>
  </div>;
}

export function Cart() {
  useSeo('Your cart');
  const { cart } = useApp();
  const [zone, setZone] = useState(session.get('mk_zone'));
  const [code, setCode] = useState(session.get('mk_code'));
  useEffect(() => { session.set('mk_zone', zone); session.set('mk_code', code); }, [zone, code]);
  const quote = useQuote(zone, code);
  if (!cart.length) return <Empty title="Your cart is empty"><Link to="/shop" className="btn btn-dark">Continue shopping</Link></Empty>;
  return (
    <div className="wrap py-8 grid lg:grid-cols-[1fr_24rem] gap-10">
      <div><h1 className="text-3xl mb-4">Your cart</h1><CartLines lines={cart} /><Link to="/shop" className="underline">Continue shopping</Link></div>
      <aside className="card space-y-4 self-start">
        <CodeAndZone {...{ zone, setZone, code, setCode }} />
        {quote.error ? <ErrorState message={quote.error} retry={quote.reload} /> : quote.data ? <Summary t={quote.data} /> : <p aria-busy="true">Calculating…</p>}
        {quote.error && code && <button className="underline" onClick={() => setCode('')}>Remove code</button>}
        {quote.error || quote.loading ? <button className="btn btn-dark w-full" disabled>Checkout</button> : <Link to="/checkout" className="btn btn-dark w-full">Checkout</Link>}
        <CartWhatsApp lines={cart} />
      </aside>
    </div>
  );
}

export function Checkout() {
  useSeo('Checkout');
  const { cart, clearCart, settings, user } = useApp();
  const go = useNavigate();
  const [zone, setZone] = useState(session.get('mk_zone'));
  const [code, setCode] = useState(session.get('mk_code'));
  const [method, setMethod] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // One key per cart contents, so a double click or retry cannot create two orders.
  const key = useRef({ sig: '', id: '' });
  const quote = useQuote(zone, code);
  const chosen = method || (settings.paystackEnabled ? 'paystack' : settings.arrangeEnabled ? 'arrange' : '');

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const payload = {
      lines: cart.map(({ productId, variantId, quantity }) => ({ productId, variantId, quantity })), zone, code, paymentMethod: chosen,
      customer: { name: f.name, email: f.email, phone: f.phone },
      delivery: { county: f.county, town: f.town, estate: f.estate, street: f.street, instructions: f.instructions },
    };
    const sig = JSON.stringify(payload);
    if (key.current.sig !== sig) key.current = { sig, id: crypto.randomUUID() };
    setBusy(true); setError('');
    try {
      const { orderId, token } = await api<{ orderId: string; token: string }>('/api/orders/create', { ...payload, idempotencyKey: key.current.id });
      session.set(`mk_order_${orderId}`, token);
      clearCart(); session.set('mk_code', '');
      if (chosen === 'paystack') {
        try { const { url } = await api<{ url: string }>('/api/payments/initialize', { orderId, token }); window.location.assign(url); return; }
        catch { /* order saved as unpaid; the confirmation page offers a retry */ }
      }
      go(`/order-success/${orderId}`, { replace: true });
    } catch (err) { setError((err as Error).message); setBusy(false); }
  };
  if (!cart.length && !busy) return <Empty title="Your cart is empty"><Link to="/shop" className="btn btn-dark">Shop furniture</Link></Empty>;
  return (
    <form onSubmit={submit} className="wrap py-8 grid lg:grid-cols-[1fr_26rem] gap-10">
      <div className="space-y-8">
        <h1 className="text-3xl">Checkout</h1>
        {!user && <p className="text-sm text-muted">Checking out as a guest. <Link to="/login" state={{ from: '/checkout' }} className="underline">Sign in</Link></p>}
        <fieldset className="grid sm:grid-cols-2 gap-3"><legend className="font-serif text-xl mb-3">Your details</legend>
          <Field label="Full name" name="name" autoComplete="name" required defaultValue={user?.displayName ?? ''} />
          <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={user?.email ?? ''} />
          <Field label="Phone (07… or 01…)" name="phone" type="tel" autoComplete="tel" required pattern="(\+?254|0)?\s?[17][0-9\s]{8,11}" />
        </fieldset>
        <fieldset className="grid sm:grid-cols-2 gap-3"><legend className="font-serif text-xl mb-3">Delivery</legend>
          <Field label="County" name="county" as="select" required><option value="">Choose county…</option>{COUNTIES.map((c) => <option key={c}>{c}</option>)}</Field><Field label="Town" name="town" required />
          <Field label="Estate" name="estate" /><Field label="Street or building" name="street" required autoComplete="street-address" />
          <div className="sm:col-span-2"><Field label="Additional instructions" name="instructions" as="textarea" /></div>
        </fieldset>
        <fieldset className="space-y-2"><legend className="font-serif text-xl mb-3">Payment</legend>
          {settings.paystackEnabled && <label className="card flex gap-3"><input type="radio" checked={chosen === 'paystack'} onChange={() => setMethod('paystack')} />M-Pesa or card (secure Paystack checkout)</label>}
          {settings.arrangeEnabled && <label className="card flex gap-3"><input type="radio" checked={chosen === 'arrange'} onChange={() => setMethod('arrange')} />Place order now and arrange payment with our team</label>}
          {!chosen && <p>No payment method is available. Please order on WhatsApp.</p>}
        </fieldset>
      </div>
      <aside className="card self-start space-y-4">
        <h2 className="text-xl">Order review</h2>
        <CartLines lines={cart} />
        <CodeAndZone {...{ zone, setZone, code, setCode }} />
        {quote.error ? <ErrorState message={quote.error} retry={quote.reload} /> : quote.data && <Summary t={quote.data} />}
        {error && <p role="alert" className="text-red-800">{error}</p>}
        <button className="btn btn-dark w-full" disabled={busy || !chosen || quote.loading || Boolean(quote.error) || (settings.zones.length > 0 && !zone)}>{busy ? 'Placing order…' : 'Place order'}</button>
        {settings.zones.length > 0 && !zone && <p className="text-sm text-muted">Choose a delivery option to continue.</p>}
      </aside>
    </form>
  );
}

export function OrderSuccess() {
  useSeo('Your order');
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const reference = params.get('reference');
  const token = session.get(`mk_order_${id}`);
  const [payError, setPayError] = useState('');
  const q = useAsync(async () => {
    let notice = '';
    if (reference) await api(`/api/payments/verify?reference=${encodeURIComponent(reference)}`).catch(() => { notice = 'We could not verify your payment just now. It will update automatically; do not pay twice.'; });
    return { order: await api<Order>('/api/orders/track', { orderId: id, token }), notice };
  }, [id, reference]);
  if (q.loading) return <div className="wrap py-10"><Skeleton count={4} /></div>;
  if (!q.data) return <ErrorState message={q.error ?? 'Order not found.'} retry={q.reload} />;
  const o = q.data.order;
  if (!o.customer) return <Empty title="Track this order"><Link to="/track-order" className="btn btn-dark">Enter order details</Link></Empty>;
  const pay = async () => { try { const { url } = await api<{ url: string }>('/api/payments/initialize', { orderId: id, token }); window.location.assign(url); } catch (e) { setPayError((e as Error).message); } };
  const paid = o.paymentStatus === 'paid';
  return (
    <div className="wrap max-w-2xl py-10 space-y-5">
      <h1 className="text-3xl">Order received</h1>
      <p>Order number <strong>{o.orderNumber}</strong> · {date(o.createdAt)}</p>
      {q.data.notice && <p role="alert" className="card">{q.data.notice}</p>}
      <p className="card">Payment: <strong>{paid ? 'Paid and verified' : o.paymentStatus === 'review' ? 'Under review' : 'Not yet paid'}</strong><br />
        <span className="text-muted">{paid ? 'We will contact you about delivery.' : o.paymentMethod === 'arrange' ? 'Our team will contact you to confirm payment and delivery. You can also message us now.' : 'Your order is saved. Complete payment below.'}</span></p>
      {!paid && o.paymentMethod === 'paystack' && o.paymentStatus !== 'review' && <button className="btn btn-dark" onClick={pay}>Pay {kes(o.total)}</button>}
      {payError && <p role="alert" className="text-red-800">{payError}</p>}
      <div className="card"><p className="font-medium">{o.customer.name}</p><p>{o.customer.email} · +{o.customer.phone}</p><p>{[o.delivery.street, o.delivery.estate, o.delivery.town, o.delivery.county].filter(Boolean).join(', ')}</p></div>
      <div className="card"><Items items={o.items} /><Summary t={o} /></div>
      <div className="flex flex-wrap gap-3"><Link to="/track-order" className="btn btn-line">Track order</Link><Link to="/shop" className="btn btn-line">Continue shopping</Link><WhatsApp message={`Hello Makinni Furniture Kenya, I need help with order ${o.orderNumber}.`} label="Order support" /></div>
    </div>
  );
}

export const Timeline = ({ order }: { order: Pick<Order, 'orderStatus' | 'statusHistory'> }) => (
  <ol className="space-y-3">
    {(order.orderStatus === 'cancelled' ? order.statusHistory.map((h) => h.status) : ORDER_STATUSES.filter((s) => s !== 'cancelled')).map((s, i) => {
      const hit = order.statusHistory.find((h) => h.status === s);
      return <li key={s + i} className="flex gap-3 items-center" aria-current={order.orderStatus === s ? 'step' : undefined}><span className={`size-3 rounded-full border border-ink ${hit ? 'bg-ink' : ''}`} /><span className={`capitalize ${order.orderStatus === s ? 'font-semibold' : ''}`}>{s}</span>{hit && <span className="text-sm text-muted">{date(hit.at)}</span>}</li>;
    })}
  </ol>
);

export function Track() {
  useSeo('Track your order');
  const [state, set] = useState<{ busy?: boolean; error?: string; order?: Order }>({});
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    set({ busy: true });
    try { set({ order: await api<Order>('/api/orders/track', body) }); } catch (err) { set({ error: (err as Error).message }); }
  };
  return (
    <div className="wrap max-w-lg py-10 space-y-5">
      <h1 className="text-3xl">Track your order</h1>
      <form onSubmit={submit} className="card space-y-3">
        <Field label="Order number" name="orderNumber" required placeholder="MK-XXXXXXXX" />
        <Field label="Phone number used on the order" name="phone" type="tel" required />
        <button className="btn btn-dark w-full" disabled={state.busy}>{state.busy ? 'Checking…' : 'Track order'}</button>
      </form>
      {state.error && <p role="alert">{state.error}</p>}
      {state.order && <div className="card space-y-3"><p><strong>{state.order.orderNumber}</strong> · payment {state.order.paymentStatus}</p><Timeline order={state.order} /></div>}
    </div>
  );
}

export function Wishlist() {
  useSeo('Wishlist');
  const { wishlist, products, loading, addToCart, toggleWish } = useApp();
  const saved = products.filter((p) => wishlist.includes(p.id));
  if (loading) return <div className="wrap py-8"><Skeleton /></div>;
  if (!saved.length) return <Empty title="No saved pieces yet"><Link to="/shop" className="btn btn-dark">Browse furniture</Link></Empty>;
  return (
    <div className="wrap py-8"><h1 className="text-3xl mb-6">Wishlist</h1>
      <ProductGrid products={saved} />
      <ul className="mt-10 max-w-2xl divide-y divide-sand">{saved.map((p) => <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
        <div className="flex-1 min-w-40"><p className="font-medium">{p.name}</p><p className="text-sm text-muted">{p.availability.replace(/_/g, ' ')}</p></div>
        {p.variants.length ? <Link className="btn btn-dark" to={`/product/${p.slug}`}>Choose options</Link> : <button className="btn btn-dark" disabled={p.availability === 'out_of_stock'} onClick={() => addToCart({ productId: p.id, variantId: '', quantity: 1, name: p.name, slug: p.slug, image: p.images[0]?.url ?? '', price: p.price, label: '' })}>Add to cart</button>}
        <button className="underline text-sm" onClick={() => toggleWish(p.id)}>Remove</button>
      </li>)}</ul>
    </div>
  );
}
