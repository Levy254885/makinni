import { Link } from 'react-router-dom';
import { useApp } from '../context/app';
import { img, useSeo } from '../lib/utils';
import { ProductGrid } from '../components/shop';
import { Newsletter } from '../components/layout';
import { Faq, HowToOrder, ServiceStrip } from '../components/extras';
import { Skeleton } from '../components/ui';
import type { Block } from '../types';

export function Feature({ block, cta, to, flip }: { block: Block; cta: string; to: string; flip?: boolean }) {
  if (!block.title) return null;
  return (
    <section className="wrap py-8 md:py-14">
      <div className={`grid bg-white ${block.image ? 'md:grid-cols-2' : ''}`}>
        {block.image && <img src={img(block.image, 1000)} alt={block.title} loading="lazy" className={`w-full h-72 md:h-full object-cover ${flip ? 'md:order-2' : ''}`} />}
        <div className="p-8 md:p-16 self-center">
          <h2 className="text-3xl md:text-4xl mb-4">{block.title}</h2>
          <p className="text-muted mb-6 whitespace-pre-line max-w-prose">{block.body}</p>
          <Link to={block.link || to} className="btn btn-line">{cta}</Link>
        </div>
      </div>
    </section>
  );
}
export default function Home() {
  const { content: c, settings, categories, products, loading } = useApp();
  useSeo(settings.seoTitle, settings.seoDescription, { '@context': 'https://schema.org', '@type': 'FurnitureStore', name: settings.storeName, telephone: `+${settings.whatsapp}`, email: settings.email, url: location.origin });
  const tiles = (c.featuredCategoryIds.length ? categories.filter((x) => c.featuredCategoryIds.includes(x.id)) : categories.filter((x) => !x.parentId)).slice(0, 6);
  const best = products.filter((p) => p.bestSeller).slice(0, 4);
  const featured = products.filter((p) => c.featuredProductIds.includes(p.id) || p.featured).slice(0, 4);
  const shelf = best.length ? best : featured;
  const newest = [...products].sort((a, b) => b.createdAt - a.createdAt).slice(0, 4);
  return (
    <>
      <section className={`relative grid place-items-center text-center min-h-[68vh] ${c.heroImage ? 'text-white' : 'bg-sand'}`}>
        {c.heroImage && <><img src={img(c.heroImage, 1920)} alt="" className="absolute inset-0 size-full object-cover" /><div className="absolute inset-0 bg-night/35" /></>}
        <div className="relative wrap py-20">
          <h1 className="text-4xl md:text-6xl mb-4">{c.heroHeading}</h1>
          <p className="max-w-xl mx-auto text-lg mb-8">{c.heroText}</p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link to={c.heroPrimaryLink || '/shop'} className={`btn ${c.heroImage ? 'btn-light' : 'btn-dark'}`}>{c.heroPrimary}</Link>
            <Link to="/about" className="btn border-current">{c.heroSecondary}</Link>
          </div>
        </div>
      </section>
      {c.promo.title && <Link to={c.promo.link || '/shop'} className="block bg-night text-white text-center p-4"><strong className="font-medium">{c.promo.title}</strong> {c.promo.body}</Link>}
      <ServiceStrip />
      {tiles.length > 0 && (
        <section className="wrap py-12"><h2 className="text-3xl mb-6">Shop by category</h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-5">
            {tiles.map((t) => (
              <Link key={t.id} to={`/category/${t.slug}`} className="relative aspect-[4/5] md:aspect-[4/3] bg-sand overflow-hidden group">
                {t.image && <img src={img(t.image.url, 800)} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />}
                <span className="absolute left-3 bottom-3 bg-white px-4 py-2 font-medium text-sm">{t.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className="wrap py-10">
        {loading ? <Skeleton count={4} /> : shelf.length > 0 && <>
          <div className="flex justify-between items-end mb-6"><h2 className="text-3xl">{best.length ? 'Best sellers' : 'Featured pieces'}</h2><Link to="/shop" className="underline text-sm">View all</Link></div>
          <ProductGrid products={shelf} />
        </>}
      </section>
      <Feature block={c.intro} cta="About Makinni" to="/about" />
      <Feature block={c.collection} cta="View collection" to="/shop" flip />
      {best.length > 0 && featured.length > 0 && <section className="wrap py-10"><h2 className="text-3xl mb-6">Featured pieces</h2><ProductGrid products={featured} /></section>}
      {newest.length > 0 && <section className="wrap py-10"><h2 className="text-3xl mb-6">New arrivals</h2><ProductGrid products={newest} /></section>}
      <Feature block={c.custom} cta="Request a custom design" to="/custom-furniture" />
      {c.why.length > 0 && <section className="wrap py-12"><h2 className="text-3xl mb-8">Why choose Makinni</h2><div className="grid md:grid-cols-3 gap-8">{c.why.map((w, i) => <div key={i} className="border-t border-accent pt-4"><h3 className="text-xl mb-2">{w.title}</h3><p className="text-muted">{w.body}</p></div>)}</div></section>}
      {c.testimonials.length > 0 && <section className="bg-white py-14"><div className="wrap grid md:grid-cols-3 gap-8">{c.testimonials.map((t, i) => <figure key={i}><blockquote className="font-serif text-xl mb-3">“{t.quote}”</blockquote><figcaption className="text-muted">{t.name}</figcaption></figure>)}</div></section>}
      {c.instagramGallery.length > 0 && <section className="wrap py-12"><h2 className="text-3xl mb-6">On Instagram</h2><div className="grid grid-cols-3 md:grid-cols-6 gap-2">{c.instagramGallery.map((g, i) => <a key={i} href={g.link || settings.instagram} target="_blank" rel="noreferrer"><img src={img(g.image, 400)} alt={g.title || 'Instagram post'} loading="lazy" className="aspect-square object-cover" /></a>)}</div></section>}
      <HowToOrder />
      <Faq />
      <Newsletter />
    </>
  );
}
