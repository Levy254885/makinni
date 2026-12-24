import type { Product } from '../types';
export const SORTS = [['featured', 'Featured'], ['newest', 'Newest'], ['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low'], ['name', 'Name']] as const;

export const facets = (list: Product[]) => ({
  colours: [...new Set(list.flatMap((p) => p.variants.map((v) => v.colour ?? '')).filter(Boolean))].sort(),
  materials: [...new Set(list.flatMap((p) => p.materials))].sort(),
});
export function filterProducts(list: Product[], params: URLSearchParams): Product[] {
  const words = (params.get('q') ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const [category, material, colour, availability] = ['category', 'material', 'colour', 'availability'].map((k) => params.get(k));
  const min = Number(params.get('min') || 0) * 100, max = Number(params.get('max') || 0) * 100;
  const sort = params.get('sort') ?? 'featured';
  return list.filter((p) => {
    const hay = `${p.name} ${p.categoryName} ${p.shortDescription} ${p.description}`.toLowerCase();
    return words.every((w) => hay.includes(w)) && (!category || p.categoryId === category)
      && (!material || p.materials.includes(material)) && (!colour || p.variants.some((v) => v.colour === colour))
      && (!availability || p.availability === availability) && p.price >= min && (!max || p.price <= max);
  }).sort((a, b) =>
    sort === 'price-asc' ? a.price - b.price : sort === 'price-desc' ? b.price - a.price : sort === 'name' ? a.name.localeCompare(b.name)
      : sort === 'newest' ? b.createdAt - a.createdAt : Number(b.featured) - Number(a.featured) || b.createdAt - a.createdAt);
}
