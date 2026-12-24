import { useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { Menu } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { useApp } from '../../context/app';
import { useSeo } from '../../lib/utils';
import { Boundary, Drawer, Empty, Skeleton } from '../../components/ui';
import type { Role } from '../../types';

const NAV: [string, string, Role[]][] = [
  ['Overview', '', ['owner', 'sales']], ['Products', 'products', ['owner', 'editor']], ['Categories', 'categories', ['owner', 'editor']],
  ['Orders', 'orders', ['owner', 'sales']], ['Customers', 'customers', ['owner', 'sales']], ['Inquiries', 'inquiries', ['owner', 'sales']],
  ['Media', 'media', ['owner', 'editor']], ['Homepage content', 'content', ['owner', 'editor']], ['Discounts', 'discounts', ['owner', 'editor']],
  ['Analytics', 'analytics', ['owner', 'sales']], ['Settings', 'settings', ['owner']],
];

export default function AdminLayout() {
  useSeo('Admin');
  const { user, role, authReady } = useApp();
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();
  if (!authReady) return <div className="wrap py-10"><Skeleton count={4} /></div>;
  if (!user) return <Navigate to="/admin/login" state={{ from: pathname }} replace />;
  if (!role) return <Empty title="Access denied"><p>This account is not a staff account.</p><button className="btn btn-line" onClick={() => void signOut(auth)}>Sign out</button></Empty>;
  const allowed = NAV.filter(([, , roles]) => roles.includes(role));
  const section = pathname.split('/')[2] ?? '';
  if (!allowed.some(([, p]) => p === section)) return <Navigate to={`/admin/${allowed[0][1]}`} replace />;
  const nav = <nav aria-label="Admin" className="flex flex-col gap-1">
    {allowed.map(([label, path]) => <NavLink key={path} end={!path} to={`/admin/${path}`} onClick={() => setMenu(false)} className={({ isActive }) => `px-3 py-2.5 text-sm rounded-sm ${isActive ? 'bg-accent text-night font-medium' : 'hover:bg-white/10'}`}>{label}</NavLink>)}
    <Link to="/" className="px-3 py-2.5 text-sm">View store</Link>
    <button className="px-3 py-2.5 text-sm text-left" onClick={() => void signOut(auth)}>Sign out</button>
  </nav>;
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="hidden lg:block bg-night text-sand p-4 print:hidden"><p className="font-serif tracking-[.18em] text-white px-3 py-3">MAKINNI</p>{nav}</aside>
      <div className="min-w-0">
        <header className="lg:hidden bg-night text-white flex items-center gap-3 p-3 print:hidden"><button aria-label="Open admin menu" className="p-2" onClick={() => setMenu(true)}><Menu /></button>Makinni admin</header>
        <Drawer open={menu} onClose={() => setMenu(false)} title="Admin" side="left">{nav}</Drawer>
        <main className="p-4 md:p-8 max-w-6xl"><Boundary key={pathname}><Outlet /></Boundary></main>
      </div>
    </div>
  );
}
