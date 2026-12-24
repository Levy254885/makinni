import { useState, type FormEvent } from 'react';
import { Link, Navigate, NavLink, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { confirmPasswordReset, createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db, getOne, list, where } from '../lib/firebase';
import { date, kes, useAsync, useSeo } from '../lib/utils';
import { useApp } from '../context/app';
import { Empty, ErrorState, Field, Skeleton } from '../components/ui';
import { Summary, Timeline } from './Commerce';
import { COUNTIES } from '../lib/counties';
import type { Address, Order } from '../types';

const friendly = (e: unknown) => {
  const code = (e as { code?: string }).code ?? '';
  if (/invalid-credential|wrong-password|user-not-found/.test(code)) return 'Email or password is incorrect.';
  if (code.includes('email-already-in-use')) return 'An account already uses that email.';
  if (code.includes('weak-password')) return 'Use a password of at least 8 characters.';
  if (code.includes('too-many-requests')) return 'Too many attempts. Please wait and try again.';
  if (code.includes('action-code')) return 'This reset link is invalid or has expired.';
  return 'Something went wrong. Please try again.';
};

export function AuthPage({ mode }: { mode: 'login' | 'register' | 'forgot' | 'reset' | 'admin' }) {
  const titles = { login: 'Sign in', register: 'Create account', forgot: 'Forgot password', reset: 'Set a new password', admin: 'Staff sign in' };
  useSeo(titles[mode]);
  const [state, set] = useState<{ busy?: boolean; error?: string; done?: string }>({});
  const go = useNavigate();
  const [params] = useSearchParams();
  const from = (useLocation().state as { from?: string } | null)?.from ?? (mode === 'admin' ? '/admin' : '/account');
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    set({ busy: true });
    try {
      if (mode === 'forgot') {
        await sendPasswordResetEmail(auth, f.email).catch((err) => { if (err.code !== 'auth/user-not-found') throw err; });
        return set({ done: 'If an account exists for that email, a reset link is on its way.' });
      }
      if (mode === 'reset') { await confirmPasswordReset(auth, params.get('oobCode') ?? '', f.password); return set({ done: 'Password changed. You can now sign in.' }); }
      if (mode === 'register') {
        const { user } = await createUserWithEmailAndPassword(auth, f.email, f.password);
        await updateProfile(user, { displayName: f.name });
        await setDoc(doc(db, 'users', user.uid), { name: f.name, email: user.email, phone: f.phone, addresses: [], createdAt: Date.now() });
      } else await signInWithEmailAndPassword(auth, f.email, f.password);
      go(from, { replace: true });
    } catch (err) { set({ error: friendly(err) }); }
  };
  return (
    <div className="wrap max-w-md py-14">
      <h1 className="text-3xl mb-6">{titles[mode]}</h1>
      <form onSubmit={submit} className="card space-y-3">
        {mode === 'register' && <><Field label="Full name" name="name" required autoComplete="name" /><Field label="Phone" name="phone" type="tel" required /></>}
        {mode !== 'reset' && <Field label="Email" name="email" type="email" required autoComplete="email" />}
        {mode !== 'forgot' && <Field label="Password" name="password" type="password" required minLength={mode === 'login' || mode === 'admin' ? 1 : 8} autoComplete={mode === 'login' || mode === 'admin' ? 'current-password' : 'new-password'} />}
        {state.error && <p role="alert" className="text-red-800">{state.error}</p>}
        {state.done && <p role="status">{state.done}</p>}
        <button className="btn btn-dark w-full" disabled={state.busy && !state.done}>{state.busy ? 'Please wait…' : titles[mode]}</button>
      </form>
      <p className="text-sm mt-4 flex gap-4">
        {mode === 'login' ? <><Link className="underline" to="/register">Create account</Link><Link className="underline" to="/forgot-password">Forgot password?</Link></> : <Link className="underline" to={mode === 'admin' ? '/forgot-password' : '/login'}>{mode === 'admin' ? 'Forgot password?' : 'Back to sign in'}</Link>}
      </p>
    </div>
  );
}

interface Profile { name: string; email: string; phone: string; addresses: Address[]; createdAt: number }

export function Account({ view = 'home' }: { view?: 'home' | 'profile' | 'orders' | 'order' | 'addresses' }) {
  useSeo('My account');
  const { user, authReady, toast } = useApp();
  const { id } = useParams();
  const { pathname } = useLocation();
  const data = useAsync(async () => {
    if (!user) return null;
    const [profile, orders] = await Promise.all([getOne<Profile>('users', user.uid), list<Order>('orders', where('customerId', '==', user.uid))]);
    return { profile: profile ?? { name: user.displayName ?? '', email: user.email ?? '', phone: '', addresses: [], createdAt: Date.now() }, orders: orders.sort((a, b) => b.createdAt - a.createdAt) };
  }, [user?.uid]);
  if (!authReady) return <div className="wrap py-10"><Skeleton count={4} /></div>;
  if (!user) return <Navigate to="/login" state={{ from: pathname }} replace />;
  if (data.error) return <ErrorState message="We could not load your account." retry={data.reload} />;
  if (!data.data) return <div className="wrap py-10"><Skeleton count={4} /></div>;
  const { profile, orders } = data.data;
  const persist = async (patch: Partial<Profile>) => {
    const { id: _id, ...clean } = { ...profile, ...patch } as Profile & { id?: string };
    try { await setDoc(doc(db, 'users', user.uid), clean); toast('Saved'); data.reload(); } catch { toast('Could not save. Try again.'); }
  };
  const order = orders.find((o) => o.id === id || o.orderId === id);
  const form = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const el = e.currentTarget; const f = Object.fromEntries(new FormData(el)) as Record<string, string>; el.reset(); return f; };
  return (
    <div className="wrap max-w-3xl py-8 space-y-5">
      <h1 className="text-3xl">My account</h1>
      <nav aria-label="Account" className="flex flex-wrap gap-4 border-b border-sand pb-2 text-sm">
        {[['Overview', '/account'], ['Profile', '/account/profile'], ['Orders', '/account/orders'], ['Addresses', '/account/addresses'], ['Wishlist', '/wishlist']].map(([l, to]) => <NavLink key={to} end to={to} className={({ isActive }) => isActive ? 'font-semibold' : ''}>{l}</NavLink>)}
        <button className="underline ml-auto" onClick={() => void signOut(auth)}>Sign out</button>
      </nav>
      {view === 'home' && <div className="card"><p className="font-medium">{profile.name}</p><p>{profile.email}</p><p>{orders.length} orders</p></div>}
      {view === 'profile' && <form key={profile.name + profile.phone} className="card space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void persist({ name: String(f.get('name')), phone: String(f.get('phone')) }); }}>
        <Field label="Name" name="name" defaultValue={profile.name} required /><Field label="Phone" name="phone" defaultValue={profile.phone} /><Field label="Email" value={profile.email} disabled /><button className="btn btn-dark">Save profile</button></form>}
      {view === 'orders' && (orders.length ? <ul className="space-y-3">{orders.map((o) => <li key={o.id}><Link to={`/account/orders/${o.orderId}`} className="card flex flex-wrap gap-3 justify-between"><span className="font-medium">{o.orderNumber}</span><span>{date(o.createdAt)}</span><span className="capitalize">{o.orderStatus}</span><span>{kes(o.total)}</span></Link></li>)}</ul> : <Empty title="No orders yet"><Link to="/shop" className="btn btn-dark">Shop</Link></Empty>)}
      {view === 'order' && (order ? <div className="card space-y-4"><h2 className="text-xl">{order.orderNumber}</h2><p>Payment: {order.paymentStatus}</p><Timeline order={order} /><ul>{order.items.map((i) => <li key={i.productId + i.variantId}>{i.quantity} × {i.name} {i.label}</li>)}</ul><Summary t={order} /></div> : <Empty title="Order not found" />)}
      {view === 'addresses' && <>
        {profile.addresses.map((a, i) => <div key={i} className="card flex justify-between gap-3"><p>{[a.street, a.estate, a.town, a.county].filter(Boolean).join(', ')}</p><button className="underline" onClick={() => confirm('Delete this address?') && void persist({ addresses: profile.addresses.filter((_, n) => n !== i) })}>Delete</button></div>)}
        <form className="card grid sm:grid-cols-2 gap-3" onSubmit={(e) => { const f = form(e) as unknown as Address; void persist({ addresses: [...profile.addresses, { ...f, instructions: f.instructions ?? '' }] }); }}>
          <Field label="County" name="county" as="select" required><option value="">Choose county…</option>{COUNTIES.map((c) => <option key={c}>{c}</option>)}</Field><Field label="Town" name="town" required /><Field label="Estate" name="estate" /><Field label="Street or building" name="street" required /><button className="btn btn-dark sm:col-span-2">Add address</button></form>
      </>}
    </div>
  );
}
