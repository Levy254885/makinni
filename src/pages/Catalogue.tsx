import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import { useApp } from '../context/app';
import { img, kes, useSeo } from '../lib/utils';
import { ProductGrid } from '../components/shop';
import { SearchBar } from '../components/layout';
import { Breadcrumbs, Drawer, Empty, Skeleton } from '../components/ui';
import { filterProducts, facets, SORTS } from '../lib/filter';

export default function Catalogue({ mode = 'shop' }: { mode?: 'shop' | 'category' | 'search' }) {
  const { slug } = useParams();
  const { products, categories, loading } = useApp();
  const [params, setParams] = useSearchParams();
  const [drawer, setDrawer] = useState(false);
  const category = mode === 'category' ? categories.find((c) => c.slug === slug) : undefined;
  const q = params.get('q') ?? '';
  const title = mode === 'search' ? (q ? `Results for “${q}”` : 'Search') : category?.name ?? 'All furniture';
  useSeo(title, category?.description, category && { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: location.origin }, { '@type': 'ListItem', position: 2, name: category.name, item: location.href }] });

  if (mode === 'category' && !loading && !category) return <Empty title="Category not found"><Link className="underline" to="/shop">Browse all furniture</Link></Empty>;
  const children = category ? categories.filter((c) => c.parentId === category.id) : [];
  const scope = category ? [category.id, ...children.map((c) => c.id)] : null;
  const base = scope ? products.filter((p) => scope.includes(p.categoryId)) : products;
  const results = filterProducts(base, params);
  const options = facets(base);
  const shown = Number(params.get('show') ?? 24);

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'show') next.delete('show');
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const active = [...params.entries()].filter(([k]) => ['category', 'min', 'max', 'material', 'colour', 'availability'].includes(k));
  const label = (k: string, v: string) => k === 'category' ? categories.find((c) => c.id === v)?.name ?? v : k === 'min' ? `From ${kes(+v * 100)}` : k === 'max' ? `Up to ${kes(+v * 100)}` : v.replace(/_/g, ' ');

  const Choice = ({ name, legend, values }: { name: string; legend: string; values: [string, string][] }) => values.length ? (
    <details open className="border-b border-sand py-3"><summary className="font-medium">{legend}</summary>
      <div className="pt-2">{values.map(([v, l]) => <label key={v} className="flex gap-2 items-center py-1.5 text-sm"><input type="checkbox" className="size-4 accent-ink" checked={params.get(name) === v} onChange={(e) => update(name, e.target.checked ? v : '')} />{l}</label>)}</div>
    </details>
  ) : null;
  const filters = (
    <div>
      {!scope && <Choice name="category" legend="Category" values={categories.map((c) => [c.id, c.name])} />}
      <details open className="border-b border-sand py-3"><summary className="font-medium">Price (KES)</summary>
        <div className="flex gap-2 pt-2">{(['min', 'max'] as const).map((k) => <input key={k + (params.get(k) ?? '')} className="field" type="number" min="0" inputMode="numeric" placeholder={k === 'min' ? 'From' : 'To'} aria-label={`${k === 'min' ? 'Minimum' : 'Maximum'} price`} defaultValue={params.get(k) ?? ''} onBlur={(e) => update(k, e.target.value)} onKeyDown={(e) => e.key === 'Enter' && update(k, e.currentTarget.value)} />)}</div>
      </details>
      <Choice name="colour" legend="Colour" values={options.colours.map((v) => [v, v])} />
      <Choice name="material" legend="Material" values={options.materials.map((v) => [v, v])} />
      <Choice name="availability" legend="Availability" values={[['in_stock', 'In stock'], ['made_to_order', 'Made to order']]} />
    </div>
  );
  const related = category ? categories.filter((c) => c.parentId === category.parentId && c.id !== category.id).slice(0, 4) : [];

  return (
    <div className="wrap">
      <Breadcrumbs items={category ? [['Shop', '/shop'], [category.name]] : [[mode === 'search' ? 'Search' : 'Shop']]} />
      {category?.banner && <img src={img(category.banner.url, 1600)} alt="" className="w-full h-44 md:h-72 object-cover mb-6" />}
      <h1 className="text-3xl md:text-4xl mb-2">{title}</h1>
      {category?.description && <p className="text-muted max-w-2xl">{category.description}</p>}
      {children.length > 0 && <nav aria-label="Subcategories" className="flex gap-2 flex-wrap mt-4">{children.map((c) => <Link key={c.id} className="bg-white border border-sand px-3 py-2 text-sm" to={`/category/${c.slug}`}>{c.name}</Link>)}</nav>}
      <div className={`mt-5 max-w-xl ${mode === 'search' ? '' : 'lg:hidden'}`}><SearchBar key={q} initial={q} /></div>
      {mode === 'search' && q && <div className="flex gap-2 flex-wrap mt-3">{categories.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())).map((c) => <Link key={c.id} className="underline text-sm" to={`/category/${c.slug}`}>{c.name}</Link>)}</div>}
      <div className="flex flex-wrap justify-between items-center gap-3 py-5">
        <p className="text-sm text-muted" role="status">{results.length} {results.length === 1 ? 'product' : 'products'}</p>
        <div className="flex gap-2">
          <button className="btn btn-line lg:hidden" onClick={() => setDrawer(true)}><SlidersHorizontal size={15} />Filters</button>
          <select className="field !w-auto text-sm" aria-label="Sort by" value={params.get('sort') ?? 'featured'} onChange={(e) => update('sort', e.target.value)}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
      </div>
      {active.length > 0 && <div className="flex flex-wrap gap-2 mb-4">{active.map(([k, v]) => <button key={k} className="bg-sand text-sm px-3 py-2 inline-flex gap-2 items-center" onClick={() => update(k, '')}>{label(k, v)}<X size={14} aria-label="remove filter" /></button>)}<button className="underline text-sm" onClick={() => setParams(q ? { q } : {}, { replace: true })}>Clear filters</button></div>}
      <div className="lg:grid lg:grid-cols-[15rem_1fr] gap-8">
        <aside className="hidden lg:block" aria-label="Filters">{filters}</aside>
        <Drawer open={drawer} onClose={() => setDrawer(false)} title="Filters" side="left">{filters}<button className="btn btn-dark w-full mt-4" onClick={() => setDrawer(false)}>Show {results.length}</button></Drawer>
        <div className="min-w-0">
          {loading ? <Skeleton /> : results.length ? <>
            <ProductGrid products={results.slice(0, shown)} cols="xl:grid-cols-4" />
            {results.length > shown && <div className="text-center mt-10"><button className="btn btn-line" onClick={() => update('show', String(shown + 24))}>Load more</button></div>}
          </> : <Empty title="Nothing matches yet"><p>Try removing a filter or searching for something else.</p><Link to="/custom-furniture" className="btn btn-line">Request a custom piece</Link></Empty>}
        </div>
      </div>
      {related.length > 0 && <section className="mt-14"><h2 className="text-2xl mb-4">Related collections</h2><div className="flex flex-wrap gap-3">{related.map((c) => <Link key={c.id} to={`/category/${c.slug}`} className="btn btn-line">{c.name}</Link>)}</div></section>}
    </div>
  );
}
