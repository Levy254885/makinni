import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { collection, doc } from 'firebase/firestore';
import { db, getOne, list } from '../../lib/firebase';
import { img, kes, slugify, useAsync } from '../../lib/utils';
import { ErrorState, Field, Skeleton } from '../../components/ui';
import { Head, ImageInput, Table, useWrite } from './shared';
import type { Category, Product } from '../../types';

export function Products() {
  const q = useAsync(() => list<Product>('products'), []);
  const [term, setTerm] = useState('');
  const w = useWrite();
  if (q.error) return <ErrorState message={q.error} retry={q.reload} />;
  const rows = (q.data ?? []).filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(term.toLowerCase()));
  return <>
    <Head title="Products"><input className="field !w-48" placeholder="Search" aria-label="Search products" value={term} onChange={(e) => setTerm(e.target.value)} /><Link to="/admin/products/new" className="btn btn-dark">Add product</Link></Head>
    {q.loading ? <Skeleton /> : <Table headings={['', 'Name', 'Price', 'Stock', 'Status', '']} rows={rows.map((p) => [
      p.images?.[0] && <img src={img(p.images[0].url, 100)} alt="" className="size-12 object-cover" />,
      <Link className="underline" to={`/admin/products/${p.id}/edit`}>{p.name}</Link>, kes(p.price), p.madeToOrder ? 'To order' : p.stockQuantity,
      <button className="underline" disabled={w.busy} onClick={async () => { if (await w.save('products', p.id, { published: !p.published, updatedAt: Date.now() })) q.reload(); }}>{p.published ? 'Published · unpublish' : 'Draft · publish'}</button>,
      <button className="text-red-800 underline" onClick={async () => { if (confirm(`Delete ${p.name}? This cannot be undone.`) && await w.remove('products', p.id)) q.reload(); }}>Delete</button>,
    ])} />}
  </>;
}

const blank = (): Omit<Product, 'id'> => ({
  name: '', slug: '', sku: '', categoryId: '', categoryName: '', shortDescription: '', description: '', price: 0, compareAtPrice: null, images: [],
  specifications: [], materials: [], dimensions: '', finish: '', assembly: '', deliveryInfo: '', variants: [], stockQuantity: 0, availability: 'in_stock',
  madeToOrder: false, productionTime: '', featured: false, bestSeller: false, published: false, seoTitle: '', seoDescription: '', createdAt: Date.now(), updatedAt: Date.now(),
});

export function ProductForm() {
  const { id } = useParams();
  const q = useAsync(async () => {
    const [product, categories, all] = await Promise.all([id ? getOne<Product>('products', id) : null, list<Category>('categories'), list<Product>('products')]);
    if (id && !product) throw new Error('Product not found.');
    return { product: product ?? { ...blank(), id: doc(collection(db, 'products')).id }, categories, all };
  }, [id]);
  if (q.error) return <ErrorState message={q.error} retry={q.reload} />;
  if (!q.data) return <Skeleton />;
  return <Editor key={q.data.product.id} {...q.data} />;
}

function Editor({ product, categories, all }: { product: Product; categories: Category[]; all: Product[] }) {
  const [p, set] = useState<Product>({ ...blank(), ...product });
  const [materials, setMaterials] = useState(p.materials.join(', '));
  const [specs, setSpecs] = useState(p.specifications.map((s) => `${s.label}: ${s.value}`).join('\n'));
  const [error, setError] = useState('');
  const w = useWrite();
  const go = useNavigate();
  const up = (patch: Partial<Product>) => set((x) => ({ ...x, ...patch }));
  const text = (key: keyof Product, label: string, area?: boolean) => <Field label={label} as={area ? 'textarea' : undefined} value={String(p[key] ?? '')} onChange={(e) => up({ [key]: e.target.value })} />;
  const money = (v: number | null | undefined) => v ? v / 100 : '';
  const cents = (v: string) => Math.round(Number(v) * 100);
  const variant = (i: number, patch: object) => up({ variants: p.variants.map((v, n) => n === i ? { ...v, ...patch } : v) });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const slug = slugify(p.slug || p.name);
    const category = categories.find((c) => c.id === p.categoryId);
    if (!slug || !category) return setError('A name and a category are required.');
    if (p.price <= 0) return setError('Enter a price above zero.');
    if (all.some((x) => x.slug === slug && x.id !== p.id)) return setError('Another product already uses this URL slug.');
    setError('');
    const { id, ...data } = p;
    const ok = await w.save('products', id, {
      ...data, slug, categoryName: category.name, updatedAt: Date.now(),
      materials: materials.split(',').map((m) => m.trim()).filter(Boolean),
      specifications: specs.split('\n').filter((l) => l.includes(':')).map((l) => ({ label: l.slice(0, l.indexOf(':')).trim(), value: l.slice(l.indexOf(':') + 1).trim() })),
    });
    if (ok) go('/admin/products');
  };
  return (
    <form onSubmit={submit} className="space-y-5">
      <Head title={product.name ? 'Edit product' : 'New product'}><button className="btn btn-dark" disabled={w.busy}>{w.busy ? 'Saving…' : 'Save product'}</button></Head>
      {error && <p role="alert" className="text-red-800">{error}</p>}
      <section className="card grid md:grid-cols-2 gap-3">
        {text('name', 'Name')}{text('slug', 'URL slug (blank = from name)')}{text('sku', 'SKU')}
        <Field label="Category" as="select" value={p.categoryId} onChange={(e) => up({ categoryId: e.target.value })}><option value="">Choose…</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Field>
        <Field label="Price (KES)" type="number" min="1" step="0.01" defaultValue={money(p.price)} onChange={(e) => up({ price: cents(e.target.value) })} />
        <Field label="Previous price (optional)" type="number" min="0" step="0.01" defaultValue={money(p.compareAtPrice)} onChange={(e) => up({ compareAtPrice: cents(e.target.value) || null })} />
        <Field label="Stock quantity" type="number" min="0" value={p.stockQuantity} onChange={(e) => up({ stockQuantity: Math.max(0, Math.floor(+e.target.value)) })} />
        <Field label="Availability" as="select" value={p.availability} onChange={(e) => up({ availability: e.target.value as Product['availability'], madeToOrder: e.target.value === 'made_to_order' })}><option value="in_stock">In stock</option><option value="made_to_order">Made to order</option><option value="out_of_stock">Out of stock</option></Field>
        {text('productionTime', 'Production time')}
        <div className="flex flex-wrap gap-4 items-center">{([['published', 'Published'], ['featured', 'Featured'], ['bestSeller', 'Best seller']] as const).map(([k, l]) => <label key={k} className="flex gap-2"><input type="checkbox" checked={p[k]} onChange={(e) => up({ [k]: e.target.checked })} />{l}</label>)}</div>
      </section>
      <section className="card"><h2 className="text-lg mb-3">Images (first is the main image)</h2><ImageInput multiple images={p.images} onChange={(images) => up({ images })} /></section>
      <section className="card space-y-3">
        <h2 className="text-lg">Variations</h2><p className="text-sm text-muted">One row per combination. Leave price or stock blank to use the product’s values.</p>
        {p.variants.map((v, i) => <div key={v.id} className="grid grid-cols-2 md:grid-cols-7 gap-2 items-center border-b border-sand pb-3">
          {(['colour', 'finish', 'size'] as const).map((k) => <input key={k} className="field" placeholder={k} aria-label={k} value={v[k] ?? ''} onChange={(e) => variant(i, { [k]: e.target.value })} />)}
          <input type="color" aria-label="Swatch colour" className="h-11 w-full" value={v.colourHex || '#b49a7b'} onChange={(e) => variant(i, { colourHex: e.target.value })} />
          <input className="field" type="number" min="0" placeholder="price" aria-label="Variant price" defaultValue={money(v.price)} onChange={(e) => variant(i, { price: cents(e.target.value) })} />
          <input className="field" type="number" min="0" placeholder="stock" aria-label="Variant stock" value={v.stock ?? ''} onChange={(e) => variant(i, { stock: e.target.value === '' ? null : Math.max(0, Math.floor(+e.target.value)) })} />
          <button type="button" className="underline" onClick={() => up({ variants: p.variants.filter((_, n) => n !== i) })}>Remove</button>
        </div>)}
        <button type="button" className="btn btn-line" onClick={() => up({ variants: [...p.variants, { id: crypto.randomUUID().slice(0, 8) }] })}>Add variation</button>
      </section>
      <section className="card grid md:grid-cols-2 gap-3">
        {text('shortDescription', 'Short description', true)}{text('description', 'Full description', true)}{text('dimensions', 'Dimensions', true)}
        <Field label="Specifications (one “Label: value” per line)" as="textarea" value={specs} onChange={(e) => setSpecs(e.target.value)} />
        <Field label="Materials (comma separated)" value={materials} onChange={(e) => setMaterials(e.target.value)} />
        {text('finish', 'Finish')}{text('assembly', 'Assembly information', true)}{text('deliveryInfo', 'Delivery information', true)}
        {text('seoTitle', 'SEO title')}{text('seoDescription', 'SEO description', true)}
      </section>
      <button className="btn btn-dark" disabled={w.busy}>Save product</button>
    </form>
  );
}

export function Categories() {
  const q = useAsync(async () => {
    const [categories, products] = await Promise.all([list<Category>('categories'), list<Product>('products')]);
    return { categories: categories.sort((a, b) => a.order - b.order), products };
  }, []);
  const [edit, setEdit] = useState<Category | null>(null);
  const w = useWrite();
  if (q.error) return <ErrorState message={q.error} retry={q.reload} />;
  if (!q.data) return <Skeleton />;
  const { categories, products } = q.data;
  const fresh = (): Category => ({ id: doc(collection(db, 'categories')).id, name: '', slug: '', description: '', image: null, banner: null, parentId: '', order: categories.length + 1, published: false });
  const up = (patch: Partial<Category>) => setEdit((c) => c && { ...c, ...patch });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const { id, ...data } = edit!;
    const slug = slugify(data.slug || data.name);
    if (!slug || categories.some((c) => c.slug === slug && c.id !== id)) return alert('Use a unique name or slug.');
    if (await w.save('categories', id, { ...data, slug })) { setEdit(null); q.reload(); }
  };
  const remove = async (c: Category) => {
    if (products.some((p) => p.categoryId === c.id) || categories.some((x) => x.parentId === c.id)) return alert('Move its products and subcategories first.');
    if (confirm(`Delete ${c.name}?`) && await w.remove('categories', c.id)) q.reload();
  };
  const starters = async () => {
    const names = ['Living Room', 'Bedroom', 'Dining Room', 'Office Furniture', 'Storage', 'Custom Furniture'].filter((n) => !categories.some((c) => c.slug === slugify(n)));
    for (const [i, name] of names.entries()) {
      const { id, ...data } = { ...fresh(), name, slug: slugify(name), order: categories.length + i + 1 };
      if (!await w.save('categories', id, data)) break;
    }
    q.reload();
  };
  return <>
    <Head title="Categories"><button className="btn btn-line" disabled={w.busy} onClick={() => void starters()}>Add starter categories</button><button className="btn btn-dark" onClick={() => setEdit(fresh())}>Add category</button></Head>
    {edit && <form key={edit.id} onSubmit={submit} className="card grid md:grid-cols-2 gap-3 mb-5">
      <Field label="Name" required value={edit.name} onChange={(e) => up({ name: e.target.value })} />
      <Field label="Slug" value={edit.slug} onChange={(e) => up({ slug: e.target.value })} />
      <Field label="Parent" as="select" value={edit.parentId} onChange={(e) => up({ parentId: e.target.value })}><option value="">None</option>{categories.filter((c) => c.id !== edit.id && !c.parentId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Field>
      <Field label="Display order" type="number" value={edit.order} onChange={(e) => up({ order: +e.target.value })} />
      <div className="md:col-span-2"><Field label="Description" as="textarea" value={edit.description} onChange={(e) => up({ description: e.target.value })} /></div>
      <div><span className="lbl">Tile image</span><ImageInput images={edit.image ? [edit.image] : []} onChange={(i) => up({ image: i[0] ?? null })} /></div>
      <div><span className="lbl">Banner</span><ImageInput images={edit.banner ? [edit.banner] : []} onChange={(i) => up({ banner: i[0] ?? null })} /></div>
      <label className="flex gap-2"><input type="checkbox" checked={edit.published} onChange={(e) => up({ published: e.target.checked })} />Published</label>
      <div className="flex gap-2"><button className="btn btn-dark" disabled={w.busy}>Save</button><button type="button" className="btn btn-line" onClick={() => setEdit(null)}>Cancel</button></div>
    </form>}
    <Table headings={['Order', 'Name', 'Parent', 'Status', '']} rows={categories.map((c) => [c.order, c.name, categories.find((x) => x.id === c.parentId)?.name ?? '—', c.published ? 'Published' : 'Hidden',
      <span className="flex gap-3"><button className="underline" onClick={() => setEdit(c)}>Edit</button><button className="underline text-red-800" onClick={() => void remove(c)}>Delete</button></span>])} />
  </>;
}
