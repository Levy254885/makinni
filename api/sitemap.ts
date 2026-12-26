import { catalog } from './_lib/catalog.js';

export async function GET(req: Request) {
  const site = process.env.SITE_URL || new URL(req.url).origin;
  const paths = ['/', '/shop', '/custom-furniture', '/about', '/contact'];
  let ok = true;
  try {
    const { data } = await catalog();
    paths.push(...data.products.map((p) => `/product/${encodeURIComponent(String(p.slug))}`));
    paths.push(...data.categories.map((c) => `/category/${encodeURIComponent(String(c.slug))}`));
  } catch (e) { ok = false; console.error(e); }
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${site}${p}</loc></url>`).join('')}</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml', ...(ok ? { 'Vercel-CDN-Cache-Control': 'max-age=86400' } : {}) } });
}
