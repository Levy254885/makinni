import { db } from './_lib/server.js';

export async function GET(req: Request) {
  const site = process.env.SITE_URL || new URL(req.url).origin;
  const paths = ['/', '/shop', '/custom-furniture', '/about', '/contact'];
  try {
    for (const [name, prefix] of [['products', '/product/'], ['categories', '/category/']]) {
      const snap = await db().collection(name).where('published', '==', true).get();
      snap.forEach((d) => paths.push(prefix + encodeURIComponent(d.get('slug'))));
    }
  } catch (e) { console.error(e); }
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${site}${p}</loc></url>`).join('')}</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml', 'Cache-Control': 's-maxage=3600' } });
}
