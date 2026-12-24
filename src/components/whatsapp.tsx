import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { FaWhatsapp } from 'react-icons/fa6';
import { X } from 'lucide-react';
import { useApp } from '../context/app';
import { kes, waLink } from '../lib/utils';
import type { CartLine } from '../types';

export const WhatsApp = ({ message, label = 'WhatsApp us', className = '' }: { message: string; label?: string; className?: string }) => {
  const { settings } = useApp();
  return (
    <a className={`btn !border-[#0b7a3b] !bg-[#0b7a3b] text-white hover:!bg-[#096531] ${className}`} href={waLink(settings.whatsapp, message)} target="_blank" rel="noreferrer">
      <FaWhatsapp size={20} aria-hidden />{label}
    </a>
  );
};

/** Sends the cart as a chat message. It is an enquiry, not a recorded order. */
export function CartWhatsApp({ lines }: { lines: CartLine[] }) {
  const items = lines.map((l) => `• ${l.quantity} x ${l.name}${l.label ? ` (${l.label})` : ''}, ${kes(l.price * l.quantity)}`);
  const total = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  return <WhatsApp className="w-full" label="Order on WhatsApp" message={['Hello Makinni Furniture Kenya, I would like to order:', ...items, `Subtotal: ${kes(total)} (before delivery)`].join('\n')} />;
}

export function FloatingWhatsApp() {
  const { settings, products } = useApp();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  if (pathname === '/checkout') return null;
  const product = pathname.startsWith('/product/') ? products.find((p) => p.slug === pathname.split('/')[2]) : undefined;
  const topics: [string, string][] = [
    ...(product ? [['About this piece', `Hello Makinni Furniture Kenya, I am interested in ${product.name}. Please share more information.`] as [string, string]] : []),
    ['General enquiry', 'Hello Makinni Furniture Kenya, I have an enquiry.'],
    ['Custom furniture', 'Hello Makinni Furniture Kenya, I would like to request custom furniture.'],
    ['Delivery question', 'Hello Makinni Furniture Kenya, I have a question about delivery.'],
    ['Order support', 'Hello Makinni Furniture Kenya, I need help with my order number: '],
  ];
  return (
    // On phones the product page already has a sticky buy bar, so the bubble stays out of its way.
    <div className={`fixed right-4 bottom-20 lg:bottom-6 z-40 print:hidden ${product ? 'hidden lg:block' : ''}`}>
      {open && (
        <div className="absolute bottom-16 right-0 w-64 bg-white shadow-xl border border-sand">
          <p className="bg-[#0b7a3b] text-white p-3 text-sm font-medium">Chat with us on WhatsApp</p>
          {topics.map(([label, message]) => <a key={label} className="block px-3 py-3 text-sm border-b border-sand hover:bg-cream" href={waLink(settings.whatsapp, message)} target="_blank" rel="noreferrer">{label}</a>)}
        </div>
      )}
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Close WhatsApp options' : 'Chat on WhatsApp'} className="size-14 rounded-full bg-[#25D366] text-white grid place-items-center shadow-lg">
        {open ? <X size={24} /> : <FaWhatsapp size={30} />}
      </button>
    </div>
  );
}
