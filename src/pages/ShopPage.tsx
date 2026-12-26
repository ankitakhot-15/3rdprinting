import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';

export function ShopPage() {
  const { loading, products, categories } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCat = searchParams.get('category') || 'all';
  const initialQuery = searchParams.get('q') || '';

  const [category, setCategory] = useState(initialCat);
  const [query, setQuery] = useState(initialQuery);
  const [maxPrice, setMaxPrice] = useState(5000);
  const [onlyNew, setOnlyNew] = useState(false);
  const [onlyBest, setOnlyBest] = useState(false);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [sort, setSort] = useState<'newest' | 'price_asc' | 'price_desc' | 'popular'>('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const filtered = useMemo(() => {
    let list = [...products];
    if (category !== 'all') {
      const cat = categories.find((c) => c.slug === category || c.id === category);
      list = list.filter((p) => p.categoryId === category || (cat && p.categoryId === cat.id));
    }
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.material.toLowerCase().includes(q) ||
          (p.categoryName || '').toLowerCase().includes(q)
      );
    }
    list = list.filter((p) => p.sellingPrice <= maxPrice);
    if (onlyNew) list = list.filter((p) => p.newArrival);
    if (onlyBest) list = list.filter((p) => p.bestSeller);
    if (onlyInStock) list = list.filter((p) => p.stock > 0);

    if (sort === 'price_asc') list.sort((a, b) => a.sellingPrice - b.sellingPrice);
    else if (sort === 'price_desc') list.sort((a, b) => b.sellingPrice - a.sellingPrice);
    else if (sort === 'popular') list.sort((a, b) => Number(b.bestSeller) - Number(a.bestSeller));
    else list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return list;
  }, [products, categories, category, query, maxPrice, onlyNew, onlyBest, onlyInStock, sort]);

  const selectCategory = (slug: string) => {
    setCategory(slug);
    const next = new URLSearchParams(searchParams);
    if (slug === 'all') next.delete('category');
    else next.set('category', slug);
    setSearchParams(next, { replace: true });
  };

  const resetFilters = () => {
    setCategory('all');
    setQuery('');
    setMaxPrice(5000);
    setOnlyNew(false);
    setOnlyBest(false);
    setOnlyInStock(false);
    setSort('newest');
    setSearchParams({}, { replace: true });
  };

  const hasActiveFilters =
    category !== 'all' || query.trim() !== '' || maxPrice < 5000 || onlyNew || onlyBest || onlyInStock;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#e4e7ec]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111318]">
            Shop All 3D Prints
          </h1>
          <p className="mt-1.5 text-sm text-[#525866]">
            {filtered.length} {filtered.length === 1 ? 'product' : 'products'} available
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:flex-none sm:w-64">
            <Search className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by name or material"
              className="w-full pl-9 pr-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
            />
          </div>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            aria-label="Sort products"
            className="px-3 py-2 bg-white border border-[#e4e7ec] rounded-lg text-sm text-[#111318] focus:border-[#4f46e5] outline-none"
          >
            <option value="newest">Newest</option>
            <option value="popular">Popularity</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>

          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#e4e7ec] rounded-lg text-sm font-medium text-[#111318]"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-8">
        {/* Filter Sidebar */}
        <aside className={`lg:col-span-3 space-y-7 ${filtersOpen ? 'block' : 'hidden lg:block'}`}>
          <div>
            <h2 className="text-xs font-semibold text-[#111318] mb-3">Categories</h2>
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => selectCategory('all')}
                className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                  category === 'all' ? 'bg-[#111318] text-white font-medium' : 'text-[#525866] hover:bg-[#f6f7f9] hover:text-[#111318]'
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => selectCategory(cat.slug)}
                  className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                    category === cat.slug
                      ? 'bg-[#111318] text-white font-medium'
                      : 'text-[#525866] hover:bg-[#f6f7f9] hover:text-[#111318]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-6 border-t border-[#e4e7ec]">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-[#111318]">Max Price</span>
              <span className="font-mono text-[#525866] tabular-nums">₹{maxPrice.toLocaleString('en-IN')}</span>
            </div>
            <input
              type="range"
              min={500}
              max={5000}
              step={100}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[#4f46e5]"
            />
          </div>

          <div className="pt-6 border-t border-[#e4e7ec] space-y-2.5 text-sm text-[#111318]">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyBest}
                onChange={(e) => setOnlyBest(e.target.checked)}
                className="rounded accent-[#4f46e5]"
              />
              <span>Best Sellers</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyNew}
                onChange={(e) => setOnlyNew(e.target.checked)}
                className="rounded accent-[#4f46e5]"
              />
              <span>New Arrivals</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyInStock}
                onChange={(e) => setOnlyInStock(e.target.checked)}
                className="rounded accent-[#4f46e5]"
              />
              <span>Available In Stock</span>
            </label>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4f46e5] hover:underline"
            >
              <X className="w-3.5 h-3.5" />
              Clear all filters
            </button>
          )}
        </aside>

        {/* Product Grid */}
        <section className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="space-y-3 animate-pulse">
                  <div className="aspect-[4/3] bg-[#f1f3f6] rounded-xl" />
                  <div className="h-4 w-24 bg-[#f1f3f6] rounded" />
                  <div className="h-5 w-44 bg-[#f1f3f6] rounded" />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-20 text-center bg-[#f6f7f9] rounded-2xl px-6">
              <p className="font-display text-xl font-bold text-[#111318]">No matching products found</p>
              <p className="mt-2 text-sm text-[#525866]">Try clearing your filters or adjusting the price slider.</p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 px-5 py-2.5 bg-[#111318] text-white text-sm font-semibold rounded-lg hover:bg-[#4f46e5] transition-colors"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-10">
              {filtered.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
