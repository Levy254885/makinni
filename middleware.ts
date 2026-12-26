import { next } from '@vercel/functions';
import { metaRetryAfter } from './api/_lib/limits.js';

export const config = { runtime: 'nodejs', matcher: ['/((?!assets/|robots.txt).*)'] };

export default function middleware(request: Request) {
  const wait = metaRetryAfter(request.headers.get('user-agent') ?? '');
  if (wait) return new Response('Too many requests', { status: 429, headers: { 'Retry-After': String(wait) } });

  // Random query strings would skip the cache and cost database reads.
  const url = new URL(request.url);
  if (['/api/catalog', '/api/sitemap', '/sitemap.xml'].includes(url.pathname) && url.search) {
    return new Response('Query strings are not allowed here', { status: 400 });
  }
  return next();
}
