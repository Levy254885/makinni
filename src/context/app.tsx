import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, configured, db, getOne, list, where, limit } from '../lib/firebase';
import { defaultContent, defaultSettings } from '../lib/defaults';
import { useAsync } from '../lib/utils';
import type { CartLine, Category, Content, Product, Role, Settings } from '../types';

interface AppState {
  settings: Settings; content: Content; categories: Category[];
  products: Product[]; loading: boolean; error?: string; reload: () => void;
  user: User | null; role: Role | null; authReady: boolean;
  cart: CartLine[]; addToCart: (l: CartLine) => void; setQty: (l: CartLine, q: number) => void; clearCart: () => void;
  cartOpen: boolean; setCartOpen: (v: boolean) => void;
  wishlist: string[]; toggleWish: (id: string) => void;
  toast: (message: string) => void;
}
const Ctx = createContext<AppState>(null!);
export const useApp = () => useContext(Ctx);

function stored<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) || '') as T; } catch { return fallback; }
}
const save = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ } };
const same = (a: CartLine, b: CartLine) => a.productId === b.productId && a.variantId === b.variantId;

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [authReady, setAuthReady] = useState(!configured);
  const staffView = useLocation().pathname.startsWith('/admin') && role !== null;

  const store = useAsync(async () => {
    let raw: { settings: Settings | null; content: Content | null; categories: Category[]; products: Product[] };
    if (!configured) raw = { settings: null, content: null, categories: [], products: [] };
    else if (staffView) {
      // Staff need live data, so admin screens read Firestore directly.
      const [settings, content, categories, products] = await Promise.all([
        getOne<Settings>('storeSettings', 'public'), getOne<Content>('homepageContent', 'main'),
        list<Category>('categories', where('published', '==', true)), list<Product>('products', where('published', '==', true), limit(500)),
      ]);
      raw = { settings, content, categories, products };
    } else {
      // Shoppers share one cached copy. No sign-in header, or the CDN would not cache it.
      const res = await fetch('/api/catalog');
      if (!res.ok) throw new Error('Could not load the store.');
      raw = await res.json();
    }
    return {
      settings: { ...defaultSettings, ...raw.settings }, content: { ...defaultContent, ...raw.content },
      categories: [...raw.categories].sort((a, b) => a.order - b.order), products: raw.products,
    };
  }, [staffView]);

  const [cart, setCart] = useState<CartLine[]>(() => stored('mk_cart', []));
  const [wishlist, setWishlist] = useState<string[]>(() => stored('mk_wish', []));
  const [cartOpen, setCartOpen] = useState(false);
  const [message, setMessage] = useState('');
  const synced = useRef<string | null>(null);

  useEffect(() => save('mk_cart', cart), [cart]);
  useEffect(() => {
    save('mk_wish', wishlist);
    if (user && synced.current === user.uid) void setDoc(doc(db, 'wishlists', user.uid), { productIds: wishlist }).catch(() => {});
  }, [wishlist, user]);

  useEffect(() => {
    if (!configured) return;
    return onAuthStateChanged(auth, async (u) => {
      setAuthReady(false);
      const admin = u ? await getOne<{ role: Role }>('adminUsers', u.uid).catch(() => null) : null;
      setUser(u); setRole(admin?.role ?? null); setAuthReady(true);
      if (u) {
        const remote = await getOne<{ productIds: string[] }>('wishlists', u.uid).catch(() => null);
        synced.current = u.uid;
        setWishlist((local) => [...new Set([...local, ...(remote?.productIds ?? [])])]);
      } else if (synced.current) { synced.current = null; setWishlist([]); }
    });
  }, []);

  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(''), 3500); return () => clearTimeout(t); }, [message]);

  const value: AppState = {
    settings: store.data?.settings ?? defaultSettings, content: store.data?.content ?? defaultContent,
    categories: store.data?.categories ?? [], products: store.data?.products ?? [],
    loading: store.loading, error: store.error, reload: store.reload,
    user, role, authReady, cart, cartOpen, setCartOpen, wishlist,
    addToCart: (line) => {
      setCart((c) => c.some((l) => same(l, line))
        ? c.map((l) => same(l, line) ? { ...line, quantity: Math.min(20, l.quantity + line.quantity) } : l)
        : [...c, line]);
      setCartOpen(true);
    },
    setQty: (line, q) => setCart((c) => q < 1 ? c.filter((l) => !same(l, line)) : c.map((l) => same(l, line) ? { ...l, quantity: Math.min(20, q) } : l)),
    clearCart: () => setCart([]),
    toggleWish: (id) => setWishlist((w) => w.includes(id) ? w.filter((x) => x !== id) : [...w, id]),
    toast: setMessage,
  };
  return (
    <Ctx.Provider value={value}>
      {children}
      <div role="status" aria-live="polite" className="fixed bottom-20 lg:bottom-4 inset-x-4 z-[60] flex justify-center pointer-events-none">
        {message && <p className="bg-night text-white text-sm px-4 py-3 rounded-sm shadow-lg">{message}</p>}
      </div>
    </Ctx.Provider>
  );
}
