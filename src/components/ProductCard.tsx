import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, Heart, Plus, Star } from 'lucide-react';
import type { Product } from '../types';
import { useStore } from '../context/StoreContext';
import { formatINR, getDiscountPercent } from '../utils/format';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addToCart, toggleWishlist, wishlist, setQuickViewProduct } = useStore();
  const navigate = useNavigate();
  const saved = wishlist.includes(product.id);
  const discount = getDiscountPercent(product.regularPrice, product.sellingPrice);
  const inStock = product.stock > 0;

  const handleBuyNow = () => {
    addToCart(product, { openDrawer: false });
    navigate('/checkout');
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="group flex flex-col h-full p-3 rounded-2xl bg-white border border-[#eef0f4] hover:border-[#d5dae3] hover:shadow-lg hover:shadow-slate-900/5 transition-all duration-300"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#f6f7f9]">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          <SafeImage
            src={product.images[0]}
            alt={product.name}
            fallbackLabel={product.name}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        </Link>

        {/* Subtle single discount or stock text marker */}
        {discount > 0 && inStock && (
          <span className="absolute top-3 left-3 bg-white/95 text-[#111318] font-mono text-[11px] font-semibold px-2.5 py-1 rounded-md shadow-sm tabular-nums">
            -{discount}%
          </span>
        )}
        {!inStock && (
          <span className="absolute top-3 left-3 bg-[#111318]/90 text-white text-[11px] font-medium px-2.5 py-1 rounded-md">
            Out of Stock
          </span>
        )}

        {/* Affordance-only action controls */}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => void toggleWishlist(product.id)}
            aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
            className={`w-9 h-9 rounded-full flex items-center justify-center bg-white/95 shadow-sm transition-colors ${
              saved ? 'text-[#4f46e5]' : 'text-[#111318] hover:text-[#4f46e5]'
            }`}
          >
            <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setQuickViewProduct(product)}
            aria-label="Quick view"
            className="w-9 h-9 rounded-full flex items-center justify-center bg-white/95 text-[#111318] hover:text-[#4f46e5] shadow-sm transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Unboxed clean metadata (zero pill soup) */}
      <div className="pt-3.5 px-1 pb-1 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 text-xs text-[#525866]">
          <span className="truncate">{product.categoryName || '3D Print'}</span>
          {product.reviewCount && product.reviewCount > 0 && product.averageRating ? (
            <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#111318] shrink-0">
              <Star className="w-3 h-3 fill-[#111318]" />
              {product.averageRating} ({product.reviewCount})
            </span>
          ) : (
            <span className="shrink-0">{inStock ? 'In Stock' : 'Sold Out'}</span>
          )}
        </div>

        <Link
          to={`/product/${product.slug}`}
          className="mt-1.5 font-display text-base font-semibold text-[#111318] hover:text-[#4f46e5] transition-colors line-clamp-1"
        >
          {product.name}
        </Link>

        <p className="mt-0.5 text-xs text-[#525866] truncate">
          {product.material} · {product.productionTime}
        </p>

        <div className="mt-auto pt-4 flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-[15px] font-semibold text-[#111318]">{formatINR(product.sellingPrice)}</span>
            {product.regularPrice > product.sellingPrice && (
              <span className="text-xs text-[#6b7280] line-through">{formatINR(product.regularPrice)}</span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!inStock}
              onClick={handleBuyNow}
              className="px-3 py-1.5 text-xs font-semibold text-[#111318] border border-[#e4e7ec] rounded-lg hover:border-[#111318] transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              Buy
            </button>
            <button
              type="button"
              disabled={!inStock}
              onClick={() => addToCart(product)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#111318] hover:bg-[#4f46e5] rounded-lg transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
