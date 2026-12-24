import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, collection, getDocs, getDoc, doc, query, where, limit, type QueryConstraint } from 'firebase/firestore';

const env = import.meta.env;
export const configured = Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID);
const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY || 'not-configured',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'not-configured',
  appId: env.VITE_FIREBASE_APP_ID,
});
export const auth = getAuth(app);
export const db = getFirestore(app);
export { where, limit };

export async function list<T>(path: string, ...constraints: QueryConstraint[]): Promise<T[]> {
  if (!configured) return [];
  const snap = await getDocs(query(collection(db, path), ...constraints));
  return snap.docs.map((d) => ({ ...(d.data() as object), id: d.id }) as T);
}
export async function getOne<T>(path: string, id: string): Promise<T | null> {
  if (!configured) return null;
  const snap = await getDoc(doc(db, path, id));
  return snap.exists() ? ({ ...(snap.data() as object), id: snap.id } as T) : null;
}
