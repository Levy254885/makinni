/** Catalogue refreshes aim to use no more than this many reads a day per Vercel region. */
export const CATALOGUE_DAILY_READS = 25_000;

/** Seconds to cache the catalogue: at least 10 minutes, longer as the catalogue grows. */
export const cacheSeconds = (readsPerRefresh: number) =>
  Math.max(600, Math.ceil((86_400 * readsPerRefresh) / CATALOGUE_DAILY_READS));

/** Requests per minute for each Meta crawler. Edit these to tighten or loosen. */
const META: [RegExp, string, number][] = [
  [/facebookexternalhit|facebookcatalog/i, 'preview', 60], // link previews, so kept generous
  [/meta-externalagent/i, 'agent', 5], // AI training crawler
  [/meta-externalfetcher|meta-externalads|meta-webindexer|facebookbot/i, 'other', 10],
];

const hits = new Map<string, { window: number; count: number }>();

/**
 * Returns seconds to wait if this Meta crawler is over its limit, otherwise 0.
 * Counted per bot (Meta uses many IP addresses). Held in memory, so it is per server instance.
 */
export function metaRetryAfter(userAgent: string, now = Date.now()): number {
  const match = META.find(([pattern]) => pattern.test(userAgent));
  if (!match) return 0;
  const [, name, max] = match;
  const window = Math.floor(now / 60_000);
  const seen = hits.get(name);
  const count = seen?.window === window ? seen.count + 1 : 1;
  hits.set(name, { window, count });
  return count > max ? 60 - Math.floor((now % 60_000) / 1000) : 0;
}
