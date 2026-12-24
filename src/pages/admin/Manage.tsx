import { useState, type FormEvent } from 'react';
import { getOne, list } from '../../lib/firebase';
import { api, date, img, kes, useAsync } from '../../lib/utils';
import { defaultContent, defaultSettings } from '../../lib/defaults';
import { ErrorState, Field, Skeleton } from '../../components/ui';
import { useApp } from '../../context/app';
import { Head, ImageInput, Table, useWrite, upload } from './shared';
import type { Block, Content, Role, Settings as S, Zone } from '../../types';

export function Media() {
  const q = useAsync(async () => (await list<{ id: string; url: string; publicId: string; alt: string; createdAt: number }>('media')).sort((a, b) => b.createdAt - a.createdAt), []);
  const [term, setTerm] = useState('');
  const w = useWrite();
  const { toast } = useApp();
  const add = async (files: FileList | null) => { try { for (const f of Array.from(files ?? [])) await upload(f, () => {}); toast('Uploaded'); } catch (e) { toast((e as Error).message); } q.reload(); };
  if (q.error) return <ErrorState message={q.error} retry={q.reload} />;
  return <>
    <Head title="Media"><input className="field !w-44" placeholder="Search" aria-label="Search media" value={term} onChange={(e) => setTerm(e.target.value)} /><label className="btn btn-dark">Upload<input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => void add(e.target.files)} /></label></Head>
    <p className="text-sm text-muted mb-3">Use “Copy URL” to reuse an image in homepage content.</p>
    {q.loading ? <Skeleton /> : <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{(q.data ?? []).filter((m) => m.alt.toLowerCase().includes(term.toLowerCase())).map((m) => <figure key={m.id} className="card !p-2 text-sm">
      <img src={img(m.url, 400)} alt={m.alt} className="aspect-square object-cover w-full" /><figcaption className="truncate">{m.alt}</figcaption>
      <button className="underline mr-3" onClick={() => void navigator.clipboard.writeText(m.url).then(() => toast('URL copied'))}>Copy URL</button>
      <button className="underline text-red-800" onClick={async () => { if (!confirm('Delete this image permanently? Check it is not used in homepage content.')) return; try { await api('/api/admin/uploads', { action: 'delete', publicId: m.publicId }); if (await w.remove('media', m.id)) q.reload(); } catch (e) { toast((e as Error).message); } }}>Delete</button>
    </figure>)}</div>}
  </>;
}

function BlockEditor({ value, onChange }: { value: Block; onChange: (b: Block) => void }) {
  return <div className="grid md:grid-cols-2 gap-3">
    <Field label="Title" value={value.title} onChange={(e) => onChange({ ...value, title: e.target.value })} />
    <Field label="Link (e.g. /shop)" value={value.link} onChange={(e) => onChange({ ...value, link: e.target.value })} />
    <Field label="Text" as="textarea" value={value.body} onChange={(e) => onChange({ ...value, body: e.target.value })} />
    <div><span className="lbl">Image</span><ImageInput images={value.image ? [{ url: value.image }] : []} onChange={(i) => onChange({ ...value, image: i[0]?.url ?? '' })} /></div>
  </div>;
}
function ListEditor<T>({ items, blank, onChange, render }: { items: T[]; blank: T; onChange: (v: T[]) => void; render: (item: T, set: (v: T) => void) => React.ReactNode }) {
  return <div className="space-y-3">
    {items.map((item, i) => <div key={i} className="border-b border-sand pb-3">{render(item, (v) => onChange(items.map((x, n) => n === i ? v : x)))}<button type="button" className="underline text-sm" onClick={() => onChange(items.filter((_, n) => n !== i))}>Remove</button></div>)}
    <button type="button" className="btn btn-line" onClick={() => onChange([...items, blank])}>Add</button>
  </div>;
}
const noBlock: Block = { title: '', body: '', image: '', link: '' };

export function HomeContent() {
  const q = useAsync(async () => ({ ...defaultContent, ...(await getOne<Content>('homepageContent', 'main')) }), []);
  if (q.error) return <ErrorState message={q.error} retry={q.reload} />;
  return q.data ? <ContentForm initial={q.data} /> : <Skeleton />;
}
function ContentForm({ initial }: { initial: Content }) {
  const [c, set] = useState(initial);
  const w = useWrite();
  const { products, categories } = useApp();
  const up = (patch: Partial<Content>) => set((x) => ({ ...x, ...patch }));
  const text = (k: keyof Content, label: string, area?: boolean) => <Field label={label} as={area ? 'textarea' : undefined} value={c[k] as string} onChange={(e) => up({ [k]: e.target.value })} />;
  const section = (title: string, child: React.ReactNode) => <details className="card"><summary className="font-serif text-lg">{title}</summary><div className="pt-4 space-y-3">{child}</div></details>;
  const picker = (key: 'featuredProductIds' | 'featuredCategoryIds', items: { id: string; name: string }[]) => <div className="grid sm:grid-cols-2 gap-1">{items.map((i) => <label key={i.id} className="flex gap-2"><input type="checkbox" checked={c[key].includes(i.id)} onChange={(e) => up({ [key]: e.target.checked ? [...c[key], i.id] : c[key].filter((x) => x !== i.id) })} />{i.name}</label>)}</div>;
  const blocks = (k: 'why' | 'instagramGallery' | 'customGallery' | 'about') => <ListEditor items={c[k]} blank={noBlock} onChange={(v) => up({ [k]: v })} render={(b, s) => <BlockEditor value={b} onChange={s} />} />;
  return <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const { id: _id, ...data } = c as Content & { id?: string }; void w.save('homepageContent', 'main', data); }}>
    <Head title="Homepage content"><button className="btn btn-dark" disabled={w.busy}>{w.busy ? 'Saving…' : 'Publish changes'}</button></Head>
    {section('Hero', <>{text('heroHeading', 'Heading')}{text('heroText', 'Description', true)}{text('heroPrimary', 'Main button label')}{text('heroPrimaryLink', 'Main button link')}{text('heroSecondary', 'Second button label')}<ImageInput images={c.heroImage ? [{ url: c.heroImage }] : []} onChange={(i) => up({ heroImage: i[0]?.url ?? '' })} /></>)}
    {([['promo', 'Promotional banner'], ['intro', 'Brand introduction'], ['collection', 'Featured collection'], ['custom', 'Custom furniture section']] as const).map(([k, l]) => <div key={k}>{section(l, <BlockEditor value={c[k]} onChange={(v) => up({ [k]: v })} />)}</div>)}
    {section('Featured products', picker('featuredProductIds', products))}
    {section('Featured categories', picker('featuredCategoryIds', categories))}
    {section('Why choose Makinni (verified claims only)', blocks('why'))}
    {section('Testimonials (client-approved only)', <ListEditor items={c.testimonials} blank={{ quote: '', name: '' }} onChange={(v) => up({ testimonials: v })} render={(t, s) => <div className="grid md:grid-cols-2 gap-3"><Field label="Quote" value={t.quote} onChange={(e) => s({ ...t, quote: e.target.value })} /><Field label="Name" value={t.name} onChange={(e) => s({ ...t, name: e.target.value })} /></div>} />)}
    {section('Instagram gallery', blocks('instagramGallery'))}
    {section('About page sections', blocks('about'))}
    {section('Custom design inspiration gallery', blocks('customGallery'))}
    {section('Footer and policies', <>{text('footerText', 'Footer description')}{text('deliveryPolicy', 'Delivery policy', true)}{text('returnsPolicy', 'Returns policy', true)}{text('privacyPolicy', 'Privacy policy', true)}{text('termsPolicy', 'Terms', true)}</>)}
  </form>;
}

interface Discount { id: string; type: 'percent' | 'fixed'; value: number; active: boolean; minSubtotal: number; expiresAt: number | null }
export function Discounts() {
  const q = useAsync(() => list<Discount>('discounts'), []);
  const w = useWrite();
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const code = f.code.toUpperCase().replace(/[^A-Z0-9_-]/g, ''), value = Number(f.value);
    if (!code || value <= 0 || (f.type === 'percent' && value > 100)) return alert('Check the code and value.');
    if (await w.save('discounts', code, { type: f.type, value: f.type === 'percent' ? value : Math.round(value * 100), active: true, minSubtotal: Math.round(Number(f.min || 0) * 100), expiresAt: f.expires ? new Date(`${f.expires}T23:59:59+03:00`).getTime() : null })) { form.reset(); q.reload(); }
  };
  if (q.error) return <ErrorState message={q.error} retry={q.reload} />;
  return <>
    <Head title="Discounts" />
    <form onSubmit={submit} className="card grid md:grid-cols-5 gap-3 items-end mb-4">
      <Field label="Code" name="code" required /><Field label="Type" name="type" as="select"><option value="percent">Percent</option><option value="fixed">KES amount</option></Field>
      <Field label="Value" name="value" type="number" min="1" required /><Field label="Minimum (KES)" name="min" type="number" min="0" /><Field label="Expires" name="expires" type="date" />
      <button className="btn btn-dark md:col-span-5" disabled={w.busy}>Save code</button>
    </form>
    <Table headings={['Code', 'Value', 'Minimum', 'Expires', 'Active', '']} rows={(q.data ?? []).map((d) => [d.id, d.type === 'percent' ? `${d.value}%` : kes(d.value), kes(d.minSubtotal), d.expiresAt ? date(d.expiresAt) : '—',
      <input type="checkbox" aria-label={`${d.id} active`} checked={d.active} onChange={async () => { if (await w.save('discounts', d.id, { active: !d.active })) q.reload(); }} />,
      <button className="underline" onClick={async () => { if (confirm(`Delete ${d.id}?`) && await w.remove('discounts', d.id)) q.reload(); }}>Delete</button>])} />
  </>;
}

const TABS = ['General', 'Delivery', 'Payments', 'Notifications', 'SEO', 'Users', 'Security'] as const;
export function Settings() {
  const q = useAsync(async () => ({ ...defaultSettings, ...(await getOne<S>('storeSettings', 'public')) }), []);
  if (q.error) return <ErrorState message={q.error} retry={q.reload} />;
  return q.data ? <SettingsForm initial={q.data} /> : <Skeleton />;
}
function SettingsForm({ initial }: { initial: S }) {
  const [s, set] = useState(initial);
  const [tab, setTab] = useState<(typeof TABS)[number]>('General');
  const w = useWrite();
  const status = useAsync(() => api<Record<string, boolean>>('/api/admin/uploads'), []);
  const up = (patch: Partial<S>) => set((x) => ({ ...x, ...patch }));
  const text = (k: keyof S, label: string, area?: boolean) => <Field label={label} as={area ? 'textarea' : undefined} value={s[k] as string} onChange={(e) => up({ [k]: e.target.value })} />;
  const state = (k: string) => status.data ? (status.data[k] ? 'Configured' : 'Not configured') : status.error ? 'Could not check' : 'Checking…';
  return <>
    <Head title="Settings">{!['Users', 'Security', 'Notifications'].includes(tab) && <button className="btn btn-dark" disabled={w.busy} onClick={() => { const { id: _id, ...data } = s as S & { id?: string }; void w.save('storeSettings', 'public', data); }}>Save settings</button>}</Head>
    <div role="tablist" className="flex flex-wrap gap-1 mb-4">{TABS.map((t) => <button key={t} role="tab" aria-selected={t === tab} onClick={() => setTab(t)} className={`px-3 py-2 text-sm ${t === tab ? 'bg-ink text-white' : 'bg-white'}`}>{t}</button>)}</div>
    <div className="card space-y-3">
      {tab === 'General' && <>{text('storeName', 'Store name')}{text('announcement', 'Announcement bar (blank hides it)')}{text('phone', 'Phone (displayed)')}{text('whatsapp', 'WhatsApp number, e.g. 2547…')}{text('email', 'Email')}{text('location', 'Location')}{text('hours', 'Business hours (only if confirmed)', true)}{text('instagram', 'Instagram URL')}{text('facebook', 'Facebook URL')}{text('tiktok', 'TikTok URL')}<span className="lbl">Logo</span><ImageInput images={s.logoUrl ? [{ url: s.logoUrl }] : []} onChange={(i) => up({ logoUrl: i[0]?.url ?? '' })} /></>}
      {tab === 'Delivery' && <><p className="text-sm text-muted">With no zones, delivery is agreed with each customer.</p><ListEditor<Zone> items={s.zones} blank={{ name: '', counties: '', fee: 0, note: '' }} onChange={(zones) => up({ zones })} render={(z, setZ) => <div className="grid md:grid-cols-4 gap-3"><Field label="Zone name" value={z.name} onChange={(e) => setZ({ ...z, name: e.target.value })} /><Field label="Counties" value={z.counties} onChange={(e) => setZ({ ...z, counties: e.target.value })} /><Field label="Fee (KES)" type="number" min="0" value={z.fee / 100} onChange={(e) => setZ({ ...z, fee: Math.max(0, Math.round(+e.target.value * 100)) })} /><Field label="Delivery note" value={z.note} onChange={(e) => setZ({ ...z, note: e.target.value })} /></div>} /></>}
      {tab === 'Payments' && <><p>Paystack server keys: <strong>{state('paystack')}</strong></p><label className="flex gap-2"><input type="checkbox" checked={s.paystackEnabled} disabled={!status.data?.paystack && !s.paystackEnabled} onChange={(e) => up({ paystackEnabled: e.target.checked })} />Accept M-Pesa and card through Paystack</label><label className="flex gap-2"><input type="checkbox" checked={s.arrangeEnabled} onChange={(e) => up({ arrangeEnabled: e.target.checked })} />Allow “order now, arrange payment”</label></>}
      {tab === 'Notifications' && <><p>Resend email: <strong>{state('email')}</strong></p><p>Admin notification address: <strong>{state('adminEmail')}</strong></p><p className="text-sm text-muted">These are set as environment variables in Vercel.</p><p>Image uploads (Cloudinary): <strong>{state('cloudinary')}</strong></p></>}
      {tab === 'SEO' && <>{text('seoTitle', 'Default page title')}{text('seoDescription', 'Default description', true)}</>}
      {tab === 'Users' && <Users />}
      {tab === 'Security' && <Audit />}
    </div>
  </>;
}
function Users() {
  const q = useAsync(() => Promise.all([list<{ id: string; email: string; role: Role }>('adminUsers'), list<{ id: string; email: string }>('users')]), []);
  const w = useWrite();
  const { user } = useApp();
  if (!q.data) return q.error ? <ErrorState message={q.error} retry={q.reload} /> : <p>Loading…</p>;
  const [staff, accounts] = q.data;
  return <>
    <p className="text-sm text-muted">Owner: everything. Editor: catalogue and content. Sales: orders, customers, inquiries. Staff first register at /register.</p>
    <Table headings={['Email', 'Role', '']} rows={staff.map((a) => [a.email, a.role, a.id === user?.uid ? 'You' : <button className="underline" onClick={async () => { if (confirm(`Remove ${a.email}?`) && await w.remove('adminUsers', a.id)) q.reload(); }}>Remove</button>])} />
    <form className="flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const account = accounts.find((a) => a.email?.toLowerCase() === String(f.get('email')).toLowerCase()); if (!account) return alert('No registered account has that email.'); if (account.id === user?.uid) return alert('You cannot change your own role.'); if (await w.save('adminUsers', account.id, { email: account.email, role: f.get('role'), createdAt: Date.now() })) q.reload(); }}>
      <input className="field !w-64" name="email" type="email" required placeholder="Staff email" aria-label="Staff email" /><select className="field !w-auto" name="role" aria-label="Role"><option>sales</option><option>editor</option><option>owner</option></select><button className="btn btn-dark">Add or change</button>
    </form>
  </>;
}
function Audit() {
  const q = useAsync(async () => (await list<{ id: string; email: string; action: string; at: number }>('auditLogs')).sort((a, b) => b.at - a.at).slice(0, 100), []);
  return <><p className="text-sm text-muted">Access is enforced by Firestore rules and server checks. Latest 100 actions:</p>{q.error ? <ErrorState message={q.error} retry={q.reload} /> : <Table headings={['When', 'Who', 'Action']} rows={(q.data ?? []).map((l) => [new Date(l.at).toLocaleString('en-KE'), l.email, l.action])} />}</>;
}
