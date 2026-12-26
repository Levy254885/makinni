import { db } from './server.js';
import { cacheSeconds } from './limits.js';

type Doc = Record<string, unknown> & { id: string };
export interface Catalog { settings: object | null; content: object | null; categories: Doc[]; products: Doc[] }

let memo: { until: number; ttl: number; data: Catalog } | null = null;
let loading: Promise<Catalog> | null = null;

async function read(): Promise<Catalog> {
  const store = db();
  const [settings, content, categories, products] = await Promise.all([
    store.doc('storeSettings/public').get(),
    store.doc('homepageContent/main').get(),
    store.collection('categories').where('published', '==', true).get(),
    store.collection('products').where('published', '==', true).limit(500).get(),
  ]);
  const list = (snap: typeof products) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));
  return { settings: settings.data() ?? null, content: content.data() ?? null, categories: list(categories), products: list(products) };
}

/** Public store data, read from Firestore once per cache period. */
export async function catalog() {
  if (memo && memo.until > Date.now()) return memo;
  loading ??= read().finally(() => { loading = null; });
  const data = await loading;
  const ttl = cacheSeconds(data.products.length + data.categories.length + 2);
  return (memo = { data, ttl, until: Date.now() + ttl * 1000 });
}
