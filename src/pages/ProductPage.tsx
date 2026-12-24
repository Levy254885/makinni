import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../context/app';
import { img, kes, useSeo } from '../lib/utils';
import { Price, ProductGrid, Quantity, WishButton } from '../components/shop';
import { WhatsApp } from '../components/whatsapp';
import { ShareButton } from '../components/extras';
import { Breadcrumbs, Empty, Skeleton } from '../components/ui';
import type { Product, Variant } from '../types';

const AXES = [['colour', 'Colour'], ['finish', 'Finish'], ['size', 'Size']] as const;

export default function ProductPage() {
  const { slug } = useParams();
  const { products, categories, loading } = useApp();
  const product = products.find((p) => p.slug === slug);
  if (loading) return <div className="wrap py-8"><Skeleton count={4} /></div>;
  if (!product) return <Empty title="Product not found"><Link className="underline" to="/shop">Browse all furniture</Link></Empty>;
  const category = categories.find((c) => c.id === product.categoryId);
  return <Detail key={product.id} p={product} categorySlug={category?.slug} related={products.filter((x) => x.categoryId === product.categoryId && x.id !== product.id).slice(0, 4)} />;
}

function Detail({ p, categorySlug, related }: { p: Product; categorySlug?: string; related: Product[] }) {
  const { addToCart, settings } = useApp();
  const go = useNavigate();
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [variant, setVariant] = useState<Variant | undefined>(p.variants[0]);
  const [qty, setQty] = useState(1);
  useEffect(() => setQty(1), [variant?.id]);
  const { products } = useApp();
  const [recent] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('mk_recent') || '[]'); } catch { return []; } });
  useEffect(() => { try { localStorage.setItem('mk_recent', JSON.stringify([p.id, ...recent.filter((x) => x !== p.id)].slice(0, 8))); } catch { /* storage blocked */ } }, [p.id]);
  const seen = recent.filter((x) => x !== p.id).flatMap((x) => products.find((y) => y.id === x) ?? []).slice(0, 4);
  const price = variant?.price || p.price;
  const soldOut = p.availability === 'out_of_stock' || (!p.madeToOrder && (variant?.stock ?? p.stockQuantity) < 1);
  const stockText = soldOut ? 'Out of stock' : p.madeToOrder ? `Made to order${p.productionTime ? ` · ${p.productionTime}` : ''}` : 'In stock';
  useSeo(p.seoTitle || p.name, p.seoDescription || p.shortDescription, {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, sku: p.sku || undefined, image: p.images.map((i) => i.url), description: p.shortDescription,
    offers: { '@type': 'Offer', priceCurrency: 'KES', price: price / 100, url: location.href, availability: `https://schema.org/${soldOut ? 'OutOfStock' : p.madeToOrder ? 'PreOrder' : 'InStock'}` },
  });

  /** Picking a value keeps the other choices where such a combination exists. */
  const choose = (axis: 'colour' | 'finish' | 'size', value: string) => {
    const matches = p.variants.filter((v) => v[axis] === value);
    const score = (v: Variant) => AXES.filter(([a]) => v[a] === variant?.[a]).length;
    setVariant(matches.sort((a, b) => score(b) - score(a))[0]);
  };
  const add = () => addToCart({ productId: p.id, variantId: variant?.id ?? '', quantity: qty, name: p.name, slug: p.slug, image: p.images[0]?.url ?? '', price, label: AXES.map(([a]) => variant?.[a]).filter(Boolean).join(' / ') });
  const step = (d: number) => setIndex((i) => (i + d + p.images.length) % p.images.length);
  const image = p.images[index];
  const sections: [string, string][] = [['Description', p.description], ['Dimensions', p.dimensions], ['Materials', p.materials.join(', ')], ['Finish', p.finish], ['Assembly', p.assembly], ['Delivery', p.deliveryInfo || settings.zones.map((z) => z.note && `${z.name}: ${z.note}`).filter(Boolean).join('\n')]];

  return (
    <div className="wrap">
      <Breadcrumbs items={[['Shop', '/shop'], ...(categorySlug ? [[p.categoryName, `/category/${categorySlug}`] as [string, string]] : []), [p.name]]} />
      <div className="grid lg:grid-cols-[3fr_2fr] gap-8 lg:gap-12">
        <div>
          <div className="relative bg-white aspect-square overflow-hidden" onMouseMove={(e) => { if (window.matchMedia('(hover: hover)').matches) { const r = e.currentTarget.getBoundingClientRect(); setZoom({ x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100 }); } }} onMouseLeave={() => setZoom(null)}>
            {image ? <img src={img(image.url, 1400)} alt={image.alt || p.name} className="size-full object-contain transition-transform" style={zoom ? { transform: 'scale(2)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined} /> : <p className="size-full grid place-items-center text-muted">Photo coming soon</p>}
            {p.images.length > 1 && <>
              <button className="absolute left-2 top-1/2 bg-white p-2.5 rounded-full shadow" aria-label="Previous image" onClick={() => step(-1)}><ChevronLeft size={18} /></button>
              <button className="absolute right-2 top-1/2 bg-white p-2.5 rounded-full shadow" aria-label="Next image" onClick={() => step(1)}><ChevronRight size={18} /></button>
            </>}
          </div>
          {p.images.length > 1 && <div className="flex gap-2 overflow-x-auto mt-2">{p.images.map((i, n) => <button key={i.url} onClick={() => setIndex(n)} aria-label={`Show image ${n + 1}`} aria-current={n === index} className={`shrink-0 size-20 border-2 ${n === index ? 'border-ink' : 'border-transparent'}`}><img src={img(i.url, 200)} alt="" className="size-full object-cover" /></button>)}</div>}
        </div>
        <div className="space-y-5">
          <div className="flex gap-3 justify-between"><h1 className="text-3xl md:text-4xl">{p.name}</h1><WishButton id={p.id} name={p.name} className="self-start border border-sand" /></div>
          <div className="text-xl"><Price price={price} compare={p.compareAtPrice} /></div>
          <p className="text-muted">{p.shortDescription}</p>
          <p className="font-medium">{stockText}{!soldOut && !p.madeToOrder && (variant?.stock ?? p.stockQuantity) <= 3 && ` · only ${variant?.stock ?? p.stockQuantity} left`}</p>
          {p.compareAtPrice && p.compareAtPrice > price ? <p className="text-sm text-[#0b7a3b] font-medium">You save {kes(p.compareAtPrice - price)}</p> : null}
          <div className="flex justify-between text-sm text-muted"><span>{p.sku && `Ref: ${p.sku}`}</span><ShareButton title={p.name} /></div>
          {AXES.map(([axis, legend]) => {
            const values = [...new Set(p.variants.map((v) => v[axis]).filter(Boolean))] as string[];
            return values.length ? <fieldset key={axis}><legend className="lbl">{legend}: {variant?.[axis]}</legend><div className="flex flex-wrap gap-2">{values.map((value) => {
              const hex = axis === 'colour' ? p.variants.find((v) => v.colour === value)?.colourHex : undefined;
              return <button key={value} aria-pressed={variant?.[axis] === value} onClick={() => choose(axis, value)} className={`min-h-11 px-3 bg-white border inline-flex items-center gap-2 text-sm ${variant?.[axis] === value ? 'border-ink border-2' : 'border-sand'}`}>{hex && <span className="size-4 rounded-full border border-black/15" style={{ background: hex }} />}{value}</button>;
            })}</div></fieldset> : null;
          })}
          <div className="sticky bottom-16 z-20 bg-cream py-3 lg:static">
            <div className="flex gap-2"><Quantity value={qty} onChange={setQty} label={p.name} /><button className="btn btn-dark flex-1" disabled={soldOut} onClick={add}>{soldOut ? 'Out of stock' : 'Add to cart'}</button></div>
            
          </div>
          <button className="btn btn-line w-full" disabled={soldOut} onClick={() => { add(); go('/checkout'); }}>Buy now</button>
          <WhatsApp className="w-full" label="Ask on WhatsApp" message={`Hello Makinni Furniture Kenya, I am interested in ${p.name}. Please share more information. ${location.href}`} />
          <p className="text-sm text-muted">Delivery is shown at checkout. <Link className="underline" to="/policy/delivery">Delivery information</Link></p>
        </div>
      </div>
      <div className="mt-12 max-w-3xl">
        {sections.filter(([, v]) => v).map(([title, value], i) => <details key={title} open={i === 0} className="border-b border-sand py-4"><summary className="font-serif text-xl">{title}</summary><p className="pt-3 whitespace-pre-line text-muted">{value}</p></details>)}
        {p.specifications.length > 0 && <details className="border-b border-sand py-4"><summary className="font-serif text-xl">Specifications</summary><dl className="pt-3 grid grid-cols-2 gap-2">{p.specifications.map((s) => <div key={s.label} className="contents"><dt className="text-muted">{s.label}</dt><dd>{s.value}</dd></div>)}</dl></details>}
      </div>
      {seen.length > 0 && <section className="mt-14"><h2 className="text-2xl mb-6">Recently viewed</h2><ProductGrid products={seen} /></section>}
      {related.length > 0 && <section className="mt-14"><h2 className="text-3xl mb-6">You may also like</h2><ProductGrid products={related} /></section>}
    </div>
  );
}
