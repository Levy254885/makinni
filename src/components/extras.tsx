import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Heart, Home, Search, ShoppingBag, LayoutGrid, Share2, CreditCard, Ruler, Truck } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import { useApp } from '../context/app';

export function BottomNav() {
  const { cart, wishlist, setCartOpen } = useApp();
  const { pathname } = useLocation();
  const item = (active: boolean) => `relative flex flex-col items-center gap-1 py-2 text-[11px] ${active ? 'text-ink font-semibold' : 'text-muted'}`;
  const count = cart.reduce((s, l) => s + l.quantity, 0);
  return (
    <nav aria-label="Quick links" className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-white border-t border-sand grid grid-cols-5 print:hidden">
      <Link to="/" className={item(pathname === '/')}><Home size={20} />Home</Link>
      <Link to="/shop" className={item(pathname === '/shop')}><LayoutGrid size={20} />Shop</Link>
      <Link to="/search" className={item(pathname === '/search')}><Search size={20} />Search</Link>
      <Link to="/wishlist" className={item(pathname === '/wishlist')}><Heart size={20} />Saved{wishlist.length > 0 && ` (${wishlist.length})`}</Link>
      <button className={item(pathname === '/cart')} onClick={() => setCartOpen(true)}><ShoppingBag size={20} />Cart{count > 0 && ` (${count})`}</button>
    </nav>
  );
}

/** Every line here describes a feature the site really has. */
export function ServiceStrip() {
  const { settings } = useApp();
  const items = [
    [FaWhatsapp, 'WhatsApp ordering', 'Ask a question or send your cart'],
    [Ruler, 'Custom requests', 'Share your sizes and ideas'],
    [CreditCard, settings.paystackEnabled ? 'M-Pesa and card' : 'Flexible ordering', settings.paystackEnabled ? 'Secure Paystack checkout' : 'Order now, arrange payment'],
    [Truck, 'Order tracking', 'Follow your order status'],
  ] as const;
  return (
    <ul className="wrap grid grid-cols-2 lg:grid-cols-4 gap-4 py-8">
      {items.map(([Icon, title, text]) => <li key={title} className="flex gap-3 items-start"><Icon size={22} aria-hidden /><div><p className="font-medium text-sm">{title}</p><p className="text-xs text-muted">{text}</p></div></li>)}
    </ul>
  );
}

export function HowToOrder() {
  const steps = [['Choose', 'Browse the collection and pick your colour, finish and size.'], ['Order', 'Check out as a guest or with an account, or message us on WhatsApp.'], ['Confirm', 'Payment is verified online, or our team arranges it with you.'], ['Track', 'Use your order number and phone to follow progress.']];
  return (
    <section className="bg-white py-14"><div className="wrap">
      <h2 className="text-3xl mb-8">How ordering works</h2>
      <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">{steps.map(([t, d], i) => <li key={t} className="border-t-2 border-accent pt-4"><span className="font-serif text-3xl">{i + 1}</span><h3 className="text-xl my-1">{t}</h3><p className="text-sm text-muted">{d}</p></li>)}</ol>
    </div></section>
  );
}

export function Faq() {
  const { settings } = useApp();
  const questions = [
    ['How do I place an order?', 'Add pieces to your cart and check out. You do not need an account. You can also send your cart to us on WhatsApp.'],
    ['How can I pay?', settings.paystackEnabled ? 'Pay by M-Pesa or card through Paystack at checkout.' : 'Place your order and our team will contact you to arrange payment.'],
    ['How much is delivery?', settings.zones.length ? 'Choose your delivery option at checkout to see the fee. If none fits, choose to arrange delivery with us.' : 'Delivery is agreed with you after you order, based on your location.'],
    ['Can I request a different size or colour?', 'Yes, send a request on the custom furniture page and we will reply about what is possible.'],
    ['How do I track my order?', 'Open Track order and enter your order number and the phone number you used.'],
  ];
  return (
    <section className="wrap max-w-3xl py-12">
      <h2 className="text-3xl mb-5">Common questions</h2>
      {questions.map(([q, a]) => <details key={q} className="border-b border-sand py-4"><summary className="font-medium">{q}</summary><p className="pt-2 text-muted">{a}</p></details>)}
      <p className="mt-5 text-sm">Something else? <Link to="/contact" className="underline">Contact us</Link></p>
    </section>
  );
}

export function ShareButton({ title }: { title: string }) {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const share = async () => {
    setBusy(true);
    try {
      if (navigator.share) await navigator.share({ title, url: location.href });
      else { await navigator.clipboard.writeText(location.href); toast('Link copied'); }
    } catch (e) { if ((e as Error).name !== 'AbortError') toast('Could not share the link.'); }
    setBusy(false);
  };
  return <button className="inline-flex items-center gap-2 text-sm underline" disabled={busy} onClick={share}><Share2 size={15} />Share</button>;
}
