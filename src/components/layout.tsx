import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Menu, Search, ShoppingBag, User } from 'lucide-react';
import { useApp } from '../context/app';
import { api, kes, waLink } from '../lib/utils';
import { FaFacebookF, FaInstagram, FaTiktok, FaWhatsapp } from 'react-icons/fa6';
import { CartWhatsApp, FloatingWhatsApp } from './whatsapp';
import { BottomNav } from './extras';
import { configured } from '../lib/firebase';
import { Boundary, Drawer, ErrorState } from './ui';
import { CartLines } from './shop';

export function SearchBar({ initial = '', onDone }: { initial?: string; onDone?: () => void }) {
  const [q, setQ] = useState(initial);
  const { products, categories } = useApp();
  const go = useNavigate();
  const term = q.trim().toLowerCase();
  const hints = term.length > 1 && term !== initial.toLowerCase() ? [
    ...categories.filter((c) => c.name.toLowerCase().includes(term)).map((c) => [c.name, `/category/${c.slug}`]),
    ...products.filter((p) => p.name.toLowerCase().includes(term)).map((p) => [p.name, `/product/${p.slug}`]),
  ].slice(0, 6) : [];
  const submit = (e: FormEvent) => { e.preventDefault(); if (term) { go(`/search?q=${encodeURIComponent(q.trim())}`); onDone?.(); } };
  return (
    <form onSubmit={submit} role="search" className="relative w-full">
      <input className="field pr-11" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search furniture" aria-label="Search furniture" />
      <button className="absolute right-0 top-0 h-full px-3" aria-label="Search"><Search size={18} /></button>
      {hints.length > 0 && <ul className="absolute z-30 inset-x-0 bg-white border border-sand shadow-md">{hints.map(([label, to]) => <li key={to}><Link to={to} onClick={() => { setQ(''); onDone?.(); }} className="block px-3 py-2.5 hover:bg-cream">{label}</Link></li>)}</ul>}
    </form>
  );
}
export function Newsletter() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<{ busy?: boolean; msg?: string }>({});
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setState({ busy: true });
    try { await api('/api/inquiries/create', { type: 'newsletter', email }); setEmail(''); setState({ msg: 'Thank you. You are on the list.' }); }
    catch (err) { setState({ msg: (err as Error).message }); }
  };
  return (
    <section className="bg-sand py-14 text-center">
      <div className="wrap max-w-xl">
        <h2 className="text-2xl mb-2">Stay in touch</h2><p className="text-muted mb-5">New pieces and offers, by email.</p>
        <form onSubmit={submit} className="flex flex-col sm:flex-row gap-2">
          <input className="field" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" aria-label="Email address" />
          <button className="btn btn-dark" disabled={state.busy}>{state.busy ? 'Sending…' : 'Subscribe'}</button>
        </form>
        <p role="status" className="text-sm mt-3">{state.msg}</p>
      </div>
    </section>
  );
}
export function Layout() {
  const { settings, content, categories, cart, wishlist, cartOpen, setCartOpen, user, error, reload } = useApp();
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); setMenu(false); setCartOpen(false); }, [pathname]);
  const top = categories.filter((c) => !c.parentId);
  const count = cart.reduce((s, l) => s + l.quantity, 0);
  const links: [string, string][] = [['Shop all', '/shop'], ...top.map((c) => [c.name, `/category/${c.slug}`] as [string, string]), ['Custom', '/custom-furniture'], ['About', '/about'], ['Contact', '/contact']];
  const Badge = ({ n }: { n: number }) => n ? <span className="absolute top-0 right-0 bg-night text-white text-[10px] rounded-full min-w-4 h-4 grid place-items-center">{n}</span> : null;
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to content</a>
      {!configured && <p className="bg-amber-100 text-center text-sm p-2">Setup mode: Firebase is not configured, so no products or orders are available.</p>}
      {settings.announcement && <p className="bg-night text-white text-center text-sm py-2 px-4">{settings.announcement}</p>}
      <header className="bg-white border-b border-sand sticky top-0 z-40">
        <div className="wrap flex items-center gap-1 h-16">
          <button className="lg:hidden p-2.5 -ml-2.5" aria-label="Open menu" onClick={() => setMenu(true)}><Menu size={22} /></button>
          <Link to="/" className="font-serif text-xl tracking-[.18em] mr-auto lg:mr-8">{settings.logoUrl ? <img src={settings.logoUrl} alt={settings.storeName} className="h-9" /> : 'MAKINNI'}</Link>
          <div className="hidden lg:block flex-1 mr-4"><SearchBar /></div>
          <Link to="/search" className="lg:hidden p-2.5" aria-label="Search"><Search size={20} /></Link>
          <Link to={user ? '/account' : '/login'} className="p-2.5 hidden min-[390px]:block" aria-label="Account"><User size={20} /></Link>
          <Link to="/wishlist" className="p-2.5 relative" aria-label={`Wishlist, ${wishlist.length} items`}><Heart size={20} /><Badge n={wishlist.length} /></Link>
          <button className="p-2.5 relative" aria-label={`Cart, ${count} items`} onClick={() => setCartOpen(true)}><ShoppingBag size={20} /><Badge n={count} /></button>
        </div>
        <nav aria-label="Main" className="wrap hidden lg:flex gap-7 pb-3 text-sm font-medium">
          {links.map(([l, to]) => <NavLink key={to} to={to} className={({ isActive }) => `border-b-2 ${isActive ? 'border-accent' : 'border-transparent hover:border-sand'}`}>{l}</NavLink>)}
        </nav>
      </header>
      <Drawer open={menu} onClose={() => setMenu(false)} title="Menu" side="left">
        <nav aria-label="Mobile" className="flex flex-col">
          {[...links, ['Track order', '/track-order'], [user ? 'My account' : 'Sign in', user ? '/account' : '/login']].map(([l, to]) => <Link key={to} to={to} onClick={() => setMenu(false)} className="py-3 border-b border-sand font-medium">{l}</Link>)}
        </nav>
      </Drawer>
      <Drawer open={cartOpen} onClose={() => setCartOpen(false)} title="Your cart">
        {cart.length ? <>
          <CartLines lines={cart} />
          <p className="flex justify-between font-semibold py-4 border-t border-sand"><span>Subtotal</span><span>{kes(cart.reduce((s, l) => s + l.price * l.quantity, 0))}</span></p>
          <Link to="/checkout" className="btn btn-dark w-full mb-2">Checkout</Link>
          <Link to="/cart" className="btn btn-line w-full mb-2">View cart</Link>
          <CartWhatsApp lines={cart} />
        </> : <p className="text-muted">Your cart is empty.</p>}
      </Drawer>
      <main id="main" className="min-h-[60vh]">
        {error && <ErrorState message="We could not load the store." retry={reload} />}
        <Boundary key={pathname}><Outlet /></Boundary>
      </main>
      <footer className="bg-night text-sand mt-16 pb-16 lg:pb-0">
        <div className="wrap py-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div><p className="font-serif text-lg text-white tracking-[.18em] mb-3">MAKINNI</p><p>{content.footerText}</p></div>
          <nav aria-label="Categories"><p className="text-white font-medium mb-3">Shop</p>{[['All furniture', '/shop'], ...top.map((c) => [c.name, `/category/${c.slug}`])].map(([l, to]) => <Link key={to} to={to} className="block py-1 hover:underline">{l}</Link>)}</nav>
          <nav aria-label="Information"><p className="text-white font-medium mb-3">Information</p>{[['About', '/about'], ['Custom furniture', '/custom-furniture'], ['Track order', '/track-order'], ['Delivery', '/policy/delivery'], ['Returns', '/policy/returns'], ['Privacy', '/policy/privacy'], ['Terms', '/policy/terms']].map(([l, to]) => <Link key={to} to={to} className="block py-1 hover:underline">{l}</Link>)}</nav>
          <div><p className="text-white font-medium mb-3">Contact</p>
            <a className="block py-1" href={`tel:+${settings.whatsapp}`}>{settings.phone}</a>
            <a className="block py-1 break-all" href={`mailto:${settings.email}`}>{settings.email}</a>
            <a className="inline-flex items-center gap-2 py-2" href={waLink(settings.whatsapp, 'Hello Makinni Furniture Kenya, I have an enquiry.')} target="_blank" rel="noreferrer"><FaWhatsapp size={20} />Chat on WhatsApp</a>
            <div className="flex gap-4 pt-2">{([['Instagram', settings.instagram, FaInstagram], ['Facebook', settings.facebook, FaFacebookF], ['TikTok', settings.tiktok, FaTiktok]] as const).filter(([, u]) => u).map(([l, u, Icon]) => <a key={l} aria-label={l} className="p-2 border border-white/20 rounded-full" href={u} target="_blank" rel="noreferrer"><Icon size={18} /></a>)}</div>
          </div>
        </div>
        <p className="wrap py-4 text-xs border-t border-white/10">© {new Date().getFullYear()} {settings.storeName} · Prices in Kenyan shillings · <button className="underline" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Back to top</button></p>
      </footer>
      <FloatingWhatsApp />
      <BottomNav />
    </>
  );
}
