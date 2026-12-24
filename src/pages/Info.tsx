import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useApp } from '../context/app';
import { api, img, useSeo } from '../lib/utils';
import { WhatsApp } from '../components/whatsapp';
import { Faq } from '../components/extras';
import { Feature } from './Home';
import { Empty, Field } from '../components/ui';

/** Shrinks a photo in the browser so uploads stay small. */
async function compress(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: bitmap.width * scale, height: bitmap.height * scale });
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

function InquiryForm({ type }: { type: 'custom' | 'contact' }) {
  const [state, set] = useState<{ busy?: boolean; error?: string; reference?: string }>({});
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const file = form.get('file') as File | null;
    form.delete('file');
    set({ busy: true });
    try {
      const image = file?.size ? await compress(file).catch(() => { throw new Error('That image could not be read. Use a JPG or PNG.'); }) : undefined;
      set(await api<{ reference: string }>('/api/inquiries/create', { ...Object.fromEntries(form), type, image }));
    } catch (err) { set({ error: (err as Error).message }); }
  };
  if (state.reference) return <div className="card" role="status"><h3 className="text-xl mb-2">Message received</h3><p>Your reference is <strong>{state.reference}</strong>. We will be in touch.</p></div>;
  return (
    <form onSubmit={submit} className="card grid sm:grid-cols-2 gap-3">
      <Field label="Name" name="name" required autoComplete="name" />
      <Field label="Phone" name="phone" type="tel" required autoComplete="tel" />
      <div className="sm:col-span-2"><Field label="Email" name="email" type="email" autoComplete="email" /></div>
      {type === 'custom' && <>
        <Field label="Furniture type" name="furnitureType" required /><Field label="Preferred dimensions" name="dimensions" />
        <Field label="Material" name="material" /><Field label="Colour" name="colour" />
        <Field label="Budget (KES)" name="budget" inputMode="numeric" /><Field label="Reference image" name="file" type="file" accept="image/jpeg,image/png,image/webp" />
      </>}
      <div className="sm:col-span-2"><Field label={type === 'custom' ? 'Describe your project' : 'Message'} name="description" as="textarea" required /></div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {state.error && <p role="alert" className="sm:col-span-2 text-red-800">{state.error}</p>}
      <button className="btn btn-dark sm:col-span-2" disabled={state.busy}>{state.busy ? 'Sending…' : 'Send'}</button>
    </form>
  );
}

export function Custom() {
  useSeo('Custom furniture', 'Request furniture made to fit your space.');
  const { content, categories } = useApp();
  return (
    <>
      <section className="bg-sand py-16 text-center" style={content.custom.image ? { background: `linear-gradient(#25221e66,#25221e66), url("${img(content.custom.image, 1600)}") center/cover`, color: '#fff' } : undefined}>
        <div className="wrap"><h1 className="text-4xl md:text-5xl mb-3">Made to fit your space.</h1><p className="max-w-xl mx-auto">{content.custom.body}</p></div>
      </section>
      <div className="wrap py-10 space-y-12">
        {categories.length > 0 && <section><h2 className="text-2xl mb-4">What can we help with?</h2><ul className="flex flex-wrap gap-2">{categories.map((c) => <li key={c.id} className="bg-white border border-sand px-3 py-2">{c.name}</li>)}</ul></section>}
        {content.customGallery.length > 0 && <section><h2 className="text-2xl mb-4">Design inspiration</h2><div className="grid grid-cols-2 md:grid-cols-4 gap-3">{content.customGallery.map((g, i) => <img key={i} src={img(g.image, 600)} alt={g.title} loading="lazy" className="aspect-square object-cover" />)}</div></section>}
        <section><h2 className="text-2xl mb-4">How it works</h2><ol className="grid md:grid-cols-3 gap-5">{['Send us your idea, sizes and a reference photo.', 'We contact you to discuss details and a quotation.', 'You decide whether to go ahead.'].map((s, i) => <li key={s} className="border-t border-accent pt-3"><span className="font-serif text-2xl">{i + 1}</span><p>{s}</p></li>)}</ol></section>
        <section className="max-w-3xl mx-auto"><h2 className="text-2xl mb-4">Request a custom design</h2><InquiryForm type="custom" />
          <div className="mt-3"><WhatsApp message="Hello Makinni Furniture Kenya, I would like to request custom furniture." label="Discuss on WhatsApp" /></div></section>
      </div>
    </>
  );
}
export function About() {
  useSeo('About us');
  const { content, settings } = useApp();
  const blocks = content.about.length ? content.about : [content.intro];
  return (
    <>
      <div className="wrap pt-12 text-center"><h1 className="text-4xl">About {settings.storeName}</h1></div>
      {blocks.map((b, i) => <Feature key={i} block={b} cta="Explore furniture" to="/shop" flip={i % 2 === 1} />)}
      <div className="text-center py-8"><Link to="/contact" className="btn btn-dark">Contact us</Link></div>
    </>
  );
}
export function Contact() {
  useSeo('Contact us');
  const { settings } = useApp();
  return (
    <div className="wrap py-10 grid md:grid-cols-2 gap-10">
      <div className="space-y-4">
        <h1 className="text-4xl">Contact us</h1>
        <a className="flex gap-3 items-center" href={`tel:+${settings.whatsapp}`}><Phone size={18} />{settings.phone}</a>
        <a className="flex gap-3 items-center break-all" href={`mailto:${settings.email}`}><Mail size={18} />{settings.email}</a>
        <p className="flex gap-3 items-center"><MapPin size={18} />{settings.location}</p>
        {settings.hours && <p className="whitespace-pre-line">{settings.hours}</p>}
        <WhatsApp message="Hello Makinni Furniture Kenya, I have an inquiry." label="Chat on WhatsApp" />
        <div className="grid gap-2 pt-2">{[['Ask about a product', 'I would like to ask about a product.'], ['Delivery question', 'I have a question about delivery.'], ['Order support', 'I need help with my order number: ']].map(([l, m]) => <WhatsApp key={l} label={l} message={`Hello Makinni Furniture Kenya, ${m}`} />)}</div>
      </div>
      <InquiryForm type="contact" />
      <div className="md:col-span-2"><Faq /></div>
    </div>
  );
}
export function Policy() {
  const { kind = '' } = useParams();
  const { content } = useApp();
  const map: Record<string, [string, string]> = { delivery: ['Delivery', content.deliveryPolicy], returns: ['Returns', content.returnsPolicy], privacy: ['Privacy', content.privacyPolicy], terms: ['Terms', content.termsPolicy] };
  const [title, text] = map[kind] ?? ['Not found', ''];
  useSeo(title);
  return <div className="wrap max-w-2xl py-10"><h1 className="text-3xl mb-4">{title}</h1><p className="whitespace-pre-line">{text || 'This policy is being finalised. Please contact us with any question.'}</p></div>;
}
export const NotFound = () => <Empty title="Page not found"><Link to="/" className="btn btn-dark">Go home</Link></Empty>;
