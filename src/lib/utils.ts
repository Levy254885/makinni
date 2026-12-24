import { useCallback, useEffect, useState, type DependencyList } from 'react';
import { auth } from './firebase';

export const kes = (cents: number) => 'KES ' + (cents / 100).toLocaleString('en-KE', { maximumFractionDigits: 2 });
export const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const date = (ms: number) => new Date(ms).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
export const waLink = (number: string, message: string) => `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

/** Cloudinary delivery transformation; other URLs pass through. */
export const img = (url: string, width: number) =>
  url.includes('res.cloudinary.com') ? url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`) : url;

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const token = await auth.currentUser?.getIdToken();
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => { throw new Error('Network error. Check your connection and try again.'); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || 'Something went wrong. Please try again.');
  return data as T;
}

export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList) {
  const [state, set] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    set((s) => ({ ...s, loading: true, error: undefined }));
    fn().then((data) => live && set({ data, loading: false }))
      .catch((e: Error) => live && set({ error: e.message, loading: false }));
    return () => { live = false; };
  }, [...deps, tick]);
  return { ...state, reload: useCallback(() => setTick((t) => t + 1), []) };
}

export function useSeo(title: string, description?: string, jsonLd?: object) {
  const ld = jsonLd ? JSON.stringify(jsonLd) : '';
  useEffect(() => {
    document.title = title.includes('Makinni') ? title : `${title} | Makinni Furniture Kenya`;
    const tag = (selector: string, create: () => HTMLElement) =>
      document.head.querySelector<HTMLElement>(selector) ?? document.head.appendChild(create());
    const meta = (key: 'name' | 'property', name: string, content: string) =>
      tag(`meta[${key}="${name}"]`, () => { const m = document.createElement('meta'); m.setAttribute(key, name); return m; }).setAttribute('content', content);
    meta('property', 'og:title', document.title);
    if (description) { meta('name', 'description', description); meta('property', 'og:description', description); }
    tag('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }))
      .setAttribute('href', location.origin + location.pathname);
    if (!ld) return;
    const script = Object.assign(document.createElement('script'), { type: 'application/ld+json', textContent: ld });
    document.head.appendChild(script);
    return () => script.remove();
  }, [title, description, ld]);
}
