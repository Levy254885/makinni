import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { list, getOne } from '../../lib/firebase';
import { api, date, kes, useAsync, waLink } from '../../lib/utils';
import { ErrorState, Field, Skeleton } from '../../components/ui';
import { useApp } from '../../context/app';
import { Summary, Timeline } from '../Commerce';
import { csv, Head, Table, useWrite } from './shared';
import { ORDER_STATUSES, type Inquiry, type Order, type Product } from '../../types';

const useOrders = () => useAsync(async () => (await list<Order>('orders')).sort((a, b) => b.createdAt - a.createdAt), []);
const sum = (orders: Order[]) => orders.filter((o) => o.paymentStatus === 'paid' && o.orderStatus !== 'cancelled').reduce((s, o) => s + o.total, 0);
const orderRow = (o: Order) => [<Link className="underline" to={`/admin/orders/${o.orderId}`}>{o.orderNumber}</Link>, date(o.createdAt), o.customer.name, kes(o.total), o.paymentStatus, o.orderStatus];
const HEADINGS = ['Order', 'Date', 'Customer', 'Total', 'Payment', 'Status'];

const inRange = (orders: Order[], from: string, to: string) => orders.filter((o) => (!from || o.createdAt >= new Date(`${from}T00:00:00+03:00`).getTime()) && (!to || o.createdAt <= new Date(`${to}T23:59:59+03:00`).getTime()));

function Bars({ data, money }: { data: [string, number][]; money?: boolean }) {
  const max = Math.max(1, ...data.map(([, v]) => v));
  return data.length ? <ul className="space-y-2 text-sm">{data.map(([label, v]) => <li key={label} className="grid grid-cols-[8rem_1fr_auto] gap-2 items-center"><span className="truncate capitalize">{label}</span><span className="h-3 bg-accent" style={{ width: `${v / max * 100}%` }} /><span>{money ? kes(v) : v}</span></li>)}</ul> : <p className="text-muted text-sm">No data yet.</p>;
}
function tally<T>(items: T[], key: (t: T) => string, value: (t: T) => number): [string, number][] {
  const map = new Map<string, number>();
  items.forEach((i) => map.set(key(i), (map.get(key(i)) ?? 0) + value(i)));
  return [...map];
}

export function Stats({ analytics }: { analytics?: boolean }) {
  const { categories, settings, content } = useApp();
  const [from, setFrom] = useState(''), [to, setTo] = useState('');
  const q = useAsync(async () => {
    const [orders, users, products] = await Promise.all([list<Order>('orders'), list<{ id: string }>('users'), list<Product>('products')]);
    return { orders: orders.sort((a, b) => b.createdAt - a.createdAt), users, products };
  }, []);
  if (q.error) return <ErrorState message={q.error} retry={q.reload} />;
  if (!q.data) return <Skeleton />;
  const orders = inRange(q.data.orders, from, to);
  const paid = orders.filter((o) => o.paymentStatus === 'paid' && o.orderStatus !== 'cancelled');
  const items = paid.flatMap((o) => o.items);
  const popular = tally(items, (i) => i.name, (i) => i.quantity).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const byDay = tally([...paid].reverse(), (o) => date(o.createdAt), (o) => o.total).slice(-14);
  const cards: [string, string | number][] = [
    ['Total orders', orders.length], ['Verified revenue', kes(sum(orders))], ['Pending orders', orders.filter((o) => o.orderStatus === 'pending').length],
    ...(analytics ? [['Products sold', items.reduce((s, i) => s + i.quantity, 0)], ['Average order value', kes(paid.length ? Math.round(sum(orders) / paid.length) : 0)]] as [string, string | number][] : [['Total products', q.data.products.length]] as [string, number][]),
    ['Registered customers', q.data.users.length],
  ];
  const panel = (title: string, child: React.ReactNode) => <section className="card"><h2 className="text-lg mb-3">{title}</h2>{child}</section>;
  return <>
    <Head title={analytics ? 'Analytics' : 'Overview'}>{analytics && <><input type="date" className="field !w-auto" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} /><input type="date" className="field !w-auto" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} /></>}</Head>
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-5">{cards.map(([l, v]) => <div key={l} className="card"><p className="text-sm text-muted">{l}</p><p className="text-xl font-semibold">{v}</p></div>)}</div>
    <div className="grid lg:grid-cols-2 gap-4 mb-5">
      {panel('Verified sales by day', <Bars money data={byDay} />)}
      {panel('Order status', <Bars data={tally(orders, (o) => o.orderStatus, () => 1)} />)}
      {panel(analytics ? 'Best sellers' : 'Popular products', <Bars data={popular} />)}
      {analytics && panel('Category revenue (before discounts)', <Bars money data={tally(items, (i) => categories.find((c) => c.id === i.categoryId)?.name ?? 'Other', (i) => i.unitPrice * i.quantity)} />)}
    </div>
    {!analytics && <Attention products={q.data.products} setup={[
      ['Add categories', categories.length > 0, '/admin/categories'], ['Publish a product', q.data.products.some((p) => p.published), '/admin/products'],
      ['Upload a hero image', Boolean(content.heroImage), '/admin/content'], ['Set delivery zones', settings.zones.length > 0, '/admin/settings'],
      ['Write your delivery and returns policies', Boolean(content.deliveryPolicy && content.returnsPolicy), '/admin/content'], ['Turn on online payment', settings.paystackEnabled, '/admin/settings'],
    ]} />}
    {!analytics && <><h2 className="text-lg mb-3">Recent orders</h2><Table headings={HEADINGS} rows={orders.slice(0, 8).map(orderRow)} /></>}
  </>;
}

function Attention({ products, setup }: { products: Product[]; setup: [string, boolean, string][] }) {
  const low = products.filter((p) => p.published && !p.madeToOrder && !p.variants.some((v) => v.stock != null) && p.stockQuantity <= 3);
  const todo = setup.filter(([, done]) => !done);
  return <div className="grid lg:grid-cols-2 gap-4 mb-5">
    {todo.length > 0 && <section className="card"><h2 className="text-lg mb-2">Finish setting up ({setup.length - todo.length}/{setup.length})</h2><ul>{todo.map(([label, , to]) => <li key={label}><Link className="underline block py-1.5" to={to}>{label}</Link></li>)}</ul></section>}
    <section className="card"><h2 className="text-lg mb-2">Low stock</h2>{low.length ? <ul>{low.map((p) => <li key={p.id}><Link className="underline block py-1.5" to={`/admin/products/${p.id}/edit`}>{p.name}: {p.stockQuantity} left</Link></li>)}</ul> : <p className="text-sm text-muted">No products are running low.</p>}</section>
  </div>;
}

export function Orders() {
  const q = useOrders();
  const [f, set] = useState({ term: '', status: '', payment: '', from: '', to: '' });
  if (q.error) return <ErrorState message={q.error} retry={q.reload} />;
  const rows = inRange(q.data ?? [], f.from, f.to).filter((o) => (!f.status || o.orderStatus === f.status) && (!f.payment || o.paymentStatus === f.payment)
    && `${o.orderNumber} ${o.customer.name} ${o.customer.phone} ${o.customer.email}`.toLowerCase().includes(f.term.toLowerCase()));
  const select = (key: 'status' | 'payment', label: string, values: readonly string[]) => <select className="field !w-auto" aria-label={label} value={f[key]} onChange={(e) => set({ ...f, [key]: e.target.value })}><option value="">{label}</option>{values.map((v) => <option key={v}>{v}</option>)}</select>;
  return <>
    <Head title="Orders">
      <input className="field !w-44" placeholder="Search" aria-label="Search orders" value={f.term} onChange={(e) => set({ ...f, term: e.target.value })} />
      {select('status', 'All statuses', ORDER_STATUSES)}{select('payment', 'All payments', ['unpaid', 'paid', 'failed', 'review'])}
      <input type="date" className="field !w-auto" aria-label="From date" value={f.from} onChange={(e) => set({ ...f, from: e.target.value })} /><input type="date" className="field !w-auto" aria-label="To date" value={f.to} onChange={(e) => set({ ...f, to: e.target.value })} />
    </Head>
    {q.loading ? <Skeleton /> : <Table headings={HEADINGS} rows={rows.map(orderRow)} />}
  </>;
}

export function OrderDetail() {
  const { id = '' } = useParams();
  const q = useAsync(() => getOne<Order>('orders', id), [id]);
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [ref, setRef] = useState('');
  if (q.error) return <ErrorState message={q.error} retry={q.reload} />;
  const o = q.data;
  if (!o) return q.loading ? <Skeleton /> : <ErrorState message="Order not found." />;
  const change = async (status: string, markPaid = false) => {
    if ((status === 'cancelled' || markPaid) && !confirm(markPaid ? 'Confirm you have received this money?' : 'Cancel this order?')) return;
    setBusy(true);
    try { await api('/api/orders/status', { orderId: id, status, markPaid, reference: ref }); toast('Order updated'); q.reload(); }
    catch (e) { toast((e as Error).message); }
    setBusy(false);
  };
  return <div className="space-y-4">
    <Head title={o.orderNumber}><button className="btn btn-line print:hidden" onClick={() => window.print()}>Print invoice</button><a className="btn btn-line print:hidden" target="_blank" rel="noreferrer" href={waLink(o.customer.phone, `Hello ${o.customer.name}, this is Makinni Furniture Kenya about order ${o.orderNumber}.`)}>WhatsApp customer</a></Head>
    <div className="grid md:grid-cols-2 gap-4">
      <section className="card"><h2 className="text-lg">Customer</h2><p>{o.customer.name}</p><p>{o.customer.email}</p><p>+{o.customer.phone}</p></section>
      <section className="card"><h2 className="text-lg">Delivery</h2><p>{[o.delivery.street, o.delivery.estate, o.delivery.town, o.delivery.county].filter(Boolean).join(', ')}</p><p className="text-muted">{o.delivery.instructions}</p></section>
    </div>
    <section className="card"><ul className="mb-4 divide-y divide-sand">{o.items.map((i) => <li key={i.productId + i.variantId} className="flex justify-between py-2"><span>{i.quantity} × {i.name} {i.label}</span><span>{kes(i.unitPrice * i.quantity)}</span></li>)}</ul><Summary t={o} />
      <p className="mt-3">Payment: <strong>{o.paymentStatus}</strong> ({o.paymentMethod}) {o.transactionReference && `· ${o.transactionReference}`}</p></section>
    <section className="card print:hidden space-y-3">
      <h2 className="text-lg">Update</h2>
      <Field label="Status" as="select" value={o.orderStatus} disabled={busy} onChange={(e) => void change(e.target.value)}>{ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}</Field>
      {o.paymentStatus !== 'paid' && o.orderStatus !== 'cancelled' && <div className="flex gap-2 items-end"><div className="flex-1"><Field label="Payment reference (cash, bank or till)" value={ref} onChange={(e) => setRef(e.target.value)} /></div><button className="btn btn-line" disabled={busy || !ref.trim()} onClick={() => void change(o.orderStatus, true)}>Record payment</button></div>}
      <Timeline order={o} />
    </section>
  </div>;
}

export function Customers() {
  const q = useAsync(async () => Promise.all([list<{ id: string; name: string; email: string; phone: string; createdAt: number }>('users'), list<Order>('orders')]), []);
  const [open, setOpen] = useState('');
  if (q.error) return <ErrorState message={q.error} retry={q.reload} />;
  if (!q.data) return <Skeleton />;
  const [users, orders] = q.data;
  const of = (id: string) => orders.filter((o) => o.customerId === id);
  return <>
    <Head title="Customers"><button className="btn btn-line" onClick={() => csv('customers.csv', [['Name', 'Email', 'Phone', 'Orders'], ...users.map((u) => [u.name, u.email, u.phone, of(u.id).length])])}>Export CSV</button></Head>
    <p className="text-sm text-muted mb-3">Registered accounts. Guest buyers appear under Orders.</p>
    <Table headings={['Name', 'Email', 'Phone', 'Registered', 'Orders', 'Verified purchases', '']} rows={users.map((u) => [u.name, u.email, u.phone, date(u.createdAt), of(u.id).length, kes(sum(of(u.id))), <button className="underline" onClick={() => setOpen(u.id)}>History</button>])} />
    {open && <div className="mt-5"><h2 className="text-lg mb-2">Orders for {users.find((u) => u.id === open)?.name}</h2><Table headings={HEADINGS} rows={of(open).map(orderRow)} /></div>}
  </>;
}

export function Inquiries() {
  const q = useAsync(async () => (await list<Inquiry>('inquiries')).sort((a, b) => b.createdAt - a.createdAt), []);
  const [type, setType] = useState('custom');
  const w = useWrite();
  if (q.error) return <ErrorState message={q.error} retry={q.reload} />;
  const rows = (q.data ?? []).filter((i) => i.type === type);
  return <>
    <Head title="Inquiries"><select className="field !w-auto" aria-label="Inquiry type" value={type} onChange={(e) => setType(e.target.value)}><option value="custom">Custom furniture</option><option value="contact">Contact messages</option><option value="newsletter">Newsletter sign-ups</option></select>
      {type === 'newsletter' && <button className="btn btn-line" onClick={() => csv('subscribers.csv', [['Email'], ...rows.map((r) => [r.email])])}>Export CSV</button>}</Head>
    {q.loading ? <Skeleton /> : !rows.length ? <p className="text-muted">Nothing here yet.</p> : <div className="space-y-3">{rows.map((i) => <article key={i.id} className="card space-y-2">
      <p className="font-medium">{i.reference} · {date(i.createdAt)}</p><p>{[i.name, i.phone, i.email].filter(Boolean).join(' · ')}</p>
      {type !== 'newsletter' && <>
        <p className="text-sm">{[['Type', i.furnitureType], ['Size', i.dimensions], ['Material', i.material], ['Colour', i.colour], ['Budget', i.budget]].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(' · ')}</p>
        <p className="whitespace-pre-line">{i.description}</p>
        {i.referenceImage && <a className="underline" href={i.referenceImage.url} target="_blank" rel="noreferrer">View reference image</a>}
        <div className="grid sm:grid-cols-[12rem_1fr] gap-2">
          <select className="field" aria-label="Status" value={i.status} onChange={async (e) => { if (await w.save('inquiries', i.id, { status: e.target.value })) q.reload(); }}>{['new', 'contacted', 'quoted', 'accepted', 'rejected'].map((s) => <option key={s}>{s}</option>)}</select>
          <textarea className="field" aria-label="Internal notes" placeholder="Internal notes (saved when you leave the box)" defaultValue={i.notes} onBlur={(e) => e.target.value !== i.notes && void w.save('inquiries', i.id, { notes: e.target.value })} />
        </div>
      </>}
    </article>)}</div>}
  </>;
}
