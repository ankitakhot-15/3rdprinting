import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../context/StoreContext';
import { formatINR, getDiscountPercent } from '../utils/format';
import { SafeImage } from './SafeImage';

export function QuickViewModal() {
  const { quickViewProduct, setQuickViewProduct, addToCart } = useStore();
  const navigate = useNavigate();
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');

  useEffect(() => {
    if (quickViewProduct) {
      setColor(quickViewProduct.colors[0] || 'Standard');
      setSize(quickViewProduct.sizes[0] || 'Standard');
    }
  }, [quickViewProduct]);

  const handleClose = () => setQuickViewProduct(null);

  return (
    <AnimatePresence>
      {quickViewProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-2"
          >
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close quick view"
              className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-white/90 flex items-center justify-center text-[#111318] hover:text-[#4f46e5] shadow-sm"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="aspect-[4/3] md:aspect-auto bg-[#f6f7f9] h-full">
              <SafeImage
                src={quickViewProduct.images[0]}
                alt={quickViewProduct.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="p-6 sm:p-8 flex flex-col">
              <p className="text-xs text-[#525866]">
                {quickViewProduct.categoryName} · {quickViewProduct.material}
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-bold text-[#111318]">
                {quickViewProduct.name}
              </h2>
              <div className="mt-3 flex items-baseline gap-2.5 font-mono tabular-nums">
                <span className="text-xl font-bold text-[#111318]">
                  {formatINR(quickViewProduct.sellingPrice)}
                </span>
                {quickViewProduct.regularPrice > quickViewProduct.sellingPrice && (
                  <>
                    <span className="text-sm text-[#6b7280] line-through">
                      {formatINR(quickViewProduct.regularPrice)}
                    </span>
                    <span className="text-xs font-semibold text-[#4f46e5]">
                      Save {getDiscountPercent(quickViewProduct.regularPrice, quickViewProduct.sellingPrice)}%
                    </span>
                  </>
                )}
              </div>

              <p className="mt-4 text-sm text-[#525866] leading-relaxed line-clamp-3">
                {quickViewProduct.description}
              </p>

              {quickViewProduct.colors.length > 0 && (
                <div className="mt-5">
                  <p className="text-xs font-semibold text-[#111318] mb-2">Colour: {color}</p>
                  <div className="flex flex-wrap gap-2">
                    {quickViewProduct.colors.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                          color === c
                            ? 'border-[#111318] bg-[#111318] text-white'
                            : 'border-[#e4e7ec] text-[#111318] hover:border-[#9ca3af]'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {quickViewProduct.sizes.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-semibold text-[#111318] mb-2">Size: {size}</p>
                  <div className="flex flex-wrap gap-2">
                    {quickViewProduct.sizes.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSize(s)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                          size === s
                            ? 'border-[#111318] bg-[#111318] text-white'
                            : 'border-[#e4e7ec] text-[#111318] hover:border-[#9ca3af]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-6 pt-4 border-t border-[#eef0f4] space-y-2">
                <button
                  type="button"
                  disabled={quickViewProduct.stock < 1}
                  onClick={() => {
                    addToCart(quickViewProduct, { color, size });
                    handleClose();
                  }}
                  className="w-full py-3 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-40"
                >
                  {quickViewProduct.stock > 0 ? 'Add to Bag' : 'Out of Stock'}
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={quickViewProduct.stock < 1}
                    onClick={() => {
                      addToCart(quickViewProduct, { color, size, openDrawer: false });
                      handleClose();
                      navigate('/checkout');
                    }}
                    className="py-2.5 text-xs font-semibold border border-[#e4e7ec] rounded-lg hover:border-[#111318] transition-colors disabled:opacity-40"
                  >
                    Buy Now
                  </button>
                  <Link
                    to={`/product/${quickViewProduct.slug}`}
                    onClick={handleClose}
                    className="py-2.5 text-center text-xs font-semibold text-[#525866] hover:text-[#111318] border border-[#e4e7ec] rounded-lg transition-colors"
                  >
                    Full Details
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
