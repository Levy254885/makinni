import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Minus, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/app';
import { img, kes, waLink } from '../lib/utils';
import { FaWhatsapp } from 'react-icons/fa6';
import type { CartLine, Product } from '../types';

export const Price = ({ price, compare, from }: { price: number; compare?: number | null; from?: boolean }) => (
  <p className="font-semibold flex flex-wrap gap-x-2">
    <span>{from && <span className="font-normal text-muted">From </span>}{kes(price)}</span>
    {compare && compare > price ? <s className="text-muted font-normal">{kes(compare)}</s> : null}
  </p>
);
export function WishButton({ id, name, className = '' }: { id: string; name: string; className?: string }) {
  const { wishlist, toggleWish } = useApp();
  const on = wishlist.includes(id);
  return (
    <button className={`p-2.5 bg-white/90 rounded-full ${className}`} aria-pressed={on} aria-label={`${on ? 'Remove' : 'Save'} ${name} ${on ? 'from' : 'to'} wishlist`} onClick={() => toggleWish(id)}>
      <Heart size={18} fill={on ? 'currentColor' : 'none'} />
    </button>
  );
}
export function ProductCard({ p }: { p: Product }) {
  const [hover, setHover] = useState(false);
  const { settings } = useApp();
  const image = p.images[hover && p.images[1] ? 1 : 0];
  const swatches = [...new Map(p.variants.filter((v) => v.colourHex).map((v) => [v.colourHex, v.colour])).entries()];
  const prices = p.variants.map((v) => v.price || p.price);
  const low = prices.length ? Math.min(...prices) : p.price;
  return (
    <article className="min-w-0" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div className="relative bg-white aspect-square">
        <Link to={`/product/${p.slug}`} tabIndex={-1} aria-hidden>
          {image ? <img src={img(image.url, 600)} alt="" loading="lazy" className="size-full object-cover" /> : <span className="size-full grid place-items-center text-muted text-sm">Photo coming soon</span>}
        </Link>
        {(p.bestSeller || p.availability !== 'in_stock') && <span className="absolute top-2 left-2 bg-sand text-xs px-2 py-1">{p.availability === 'out_of_stock' ? 'Out of stock' : p.availability === 'made_to_order' ? 'Made to order' : 'Best seller'}</span>}
        {p.compareAtPrice && p.compareAtPrice > p.price ? <span className="absolute top-2 right-2 bg-night text-white text-xs px-2 py-1">−{Math.round((1 - p.price / p.compareAtPrice) * 100)}%</span> : null}
        <WishButton id={p.id} name={p.name} className="absolute bottom-2 right-2" />
      </div>
      <div className="pt-3 text-sm space-y-1">
        <h3 className="font-sans font-medium text-base leading-snug"><Link to={`/product/${p.slug}`} className="hover:underline">{p.name}</Link></h3>
        <p className="text-muted truncate">{p.categoryName}</p>
        <Price price={low} compare={p.compareAtPrice} from={prices.some((x) => x !== low)} />
        {swatches.length > 0 && <ul className="flex gap-1.5 pt-1">{swatches.map(([hex, name]) => <li key={hex} title={name} className="size-4 rounded-full border border-black/15" style={{ background: hex }}><span className="sr-only">{name}</span></li>)}</ul>}
        <a className="inline-flex items-center gap-1.5 min-h-10 text-[#0b7a3b] font-medium" href={waLink(settings.whatsapp, `Hello Makinni Furniture Kenya, I am interested in ${p.name}. Please share more information. ${location.origin}/product/${p.slug}`)} target="_blank" rel="noreferrer" aria-label={`Ask about ${p.name} on WhatsApp`}><FaWhatsapp size={18} />Enquire</a>
      </div>
    </article>
  );
}
export const ProductGrid = ({ products, cols = 'xl:grid-cols-4' }: { products: Product[]; cols?: string }) => (
  <div className={`grid grid-cols-2 md:grid-cols-3 ${cols} gap-x-3 gap-y-8 md:gap-x-5`}>{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>
);
export const Quantity = ({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) => (
  <div className="inline-flex items-center border border-sand bg-white" role="group" aria-label={`Quantity of ${label}`}>
    <button className="p-3" aria-label="Decrease quantity" disabled={value <= 1} onClick={() => onChange(value - 1)}><Minus size={14} /></button>
    <span className="w-8 text-center" aria-live="polite">{value}</span>
    <button className="p-3" aria-label="Increase quantity" disabled={value >= 20} onClick={() => onChange(value + 1)}><Plus size={14} /></button>
  </div>
);
export function CartLines({ lines }: { lines: CartLine[] }) {
  const { setQty } = useApp();
  return (
    <ul className="divide-y divide-sand">
      {lines.map((l) => (
        <li key={l.productId + l.variantId} className="flex gap-3 py-4">
          {l.image ? <img src={img(l.image, 200)} alt="" className="size-20 object-cover bg-white" /> : <div className="size-20 bg-sand/50" />}
          <div className="flex-1 min-w-0">
            <Link to={`/product/${l.slug}`} className="font-medium hover:underline">{l.name}</Link>
            {l.label && <p className="text-sm text-muted">{l.label}</p>}
            <p className="text-sm font-semibold">{kes(l.price)}</p>
            <div className="flex items-center gap-2 mt-2">
              <Quantity value={l.quantity} label={l.name} onChange={(n) => setQty(l, n)} />
              <button aria-label={`Remove ${l.name}`} className="p-3" onClick={() => setQty(l, 0)}><Trash2 size={16} /></button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
