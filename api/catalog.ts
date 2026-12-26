import { handle } from './_lib/server.js';
import { catalog } from './_lib/catalog.js';

export const GET = handle(async () => {
  const { data, ttl } = await catalog();
  return Response.json(data, { headers: {
    'Cache-Control': 'public, max-age=60',
    'Vercel-CDN-Cache-Control': `max-age=${ttl}, stale-while-revalidate=60`,
  } });
});
