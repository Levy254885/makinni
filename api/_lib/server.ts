import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { createHash } from 'node:crypto';
import { UserError } from './pricing.js';

export { UserError };
export function db() {
  if (!getApps().length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw new UserError('The store is not fully configured yet. Please order via WhatsApp.', 503);
    initializeApp({ credential: cert(JSON.parse(raw)) });
  }
  return getFirestore();
}
export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
export const sha = (s: string) => createHash('sha256').update(s).digest('hex');
export const text = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max);
export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export function handle(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    try { return await fn(req); }
    catch (e) {
      if (e instanceof UserError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Something went wrong. Please try again.' }, 500);
    }
  };
}
export async function body(req: Request): Promise<any> {
  const raw = await req.text();
  if (raw.length > 4_000_000) throw new UserError('That upload is too large.', 413);
  try { return JSON.parse(raw); } catch { throw new UserError('Invalid request.'); }
}
export async function currentUser(req: Request) {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!token) return null;
  db();
  try { return await getAuth().verifyIdToken(token); } catch { throw new UserError('Please sign in again.', 401); }
}
export async function requireAdmin(req: Request, roles: string[] = ['owner', 'editor', 'sales']) {
  const user = await currentUser(req);
  const doc = user && (await db().doc(`adminUsers/${user.uid}`).get());
  if (!user || !doc?.exists || !roles.includes(doc.get('role'))) throw new UserError('You do not have permission to do that.', 403);
  return user;
}
/** Fixed-window limiter stored in Firestore. */
export async function rateLimit(req: Request, name: string, max: number, minutes = 10) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'unknown';
  const ref = db().doc(`rateLimits/${sha(`${name}:${ip}:${Math.floor(Date.now() / (minutes * 60_000))}`)}`);
  const count = await db().runTransaction(async (t) => {
    const n = ((await t.get(ref)).get('n') ?? 0) + 1;
    t.set(ref, { n, at: Date.now() });
    return n;
  });
  if (count > max) throw new UserError('Too many attempts. Please wait a few minutes.', 429);
}
