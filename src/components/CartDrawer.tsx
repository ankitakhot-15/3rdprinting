import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../utils/format';
import { SafeImage } from './SafeImage';

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    cartSubtotal,
    offers,
    appliedCoupon,
    applyCoupon,
    clearCoupon,
    settings,
    updateCartQty,
    removeFromCart,
  } = useStore();
  const navigate = useNavigate();
  const [couponInput, setCouponInput] = useState('');
  const [applying, setApplying] = useState(false);

  const freeThreshold = settings.freeShippingThreshold || 1499;
  const discount = appliedCoupon?.discount || 0;
  const afterDiscount = Math.max(0, cartSubtotal - discount);
  const remaining = Math.max(0, freeThreshold - afterDiscount);
  const shipping = cart.length === 0 ? 0 : remaining === 0 ? 0 : settings.shippingCharge;
  const originalTotal = cartSubtotal + (cartSubtotal >= freeThreshold ? 0 : settings.shippingCharge);
  const finalTotal = afterDiscount + shipping;
  const progress = Math.min(100, Math.round((afterDiscount / freeThreshold) * 100));

  const goCheckout = () => {
    setCartOpen(false);
    navigate('/checkout');
  };

  const handleApplyCoupon = async (code?: string) => {
    const target = (code ?? couponInput).trim();
    if (!target) return;
    setApplying(true);
    const ok = await applyCoupon(target);
    if (ok) setCouponInput('');
    setApplying(false);
  };

  return createPortal(
    <AnimatePresence>
      {cartOpen && (
        <div className="fixed inset-0 z-[70] flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping bag">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
            onClick={() => setCartOpen(false)}
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md bg-white h-[100dvh] shadow-2xl flex flex-col"
          >
            <div className="px-5 sm:px-6 py-4 border-b border-[#e4e7ec] flex items-center justify-between shrink-0">
              <h2 className="font-display text-lg font-bold text-[#111318]">
                Your Bag{' '}
                <span className="text-[#525866] font-mono text-sm font-normal">
                  ({cart.reduce((s, i) => s + i.quantity, 0)})
                </span>
              </h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close bag"
                className="p-2 text-[#525866] hover:text-[#111318] rounded-lg hover:bg-[#f6f7f9]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {cart.length > 0 && (
              <div className="px-5 sm:px-6 py-3 bg-[#f6f7f9] border-b border-[#e4e7ec] shrink-0">
                <p className="text-xs text-[#111318] font-medium">
                  {remaining === 0
                    ? 'You unlocked free shipping across India.'
                    : `Add ${formatINR(remaining)} more for free shipping.`}
                </p>
                <div className="mt-2 h-1.5 w-full bg-[#e4e7ec] rounded-full overflow-hidden">
                  <div className="h-full bg-[#4f46e5] transition-all duration-300" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <ShoppingBag className="w-10 h-10 text-[#9ca3af] stroke-[1.5] mb-3" />
                  <p className="font-display text-lg font-semibold text-[#111318]">Your bag is empty</p>
                  <p className="mt-1 text-sm text-[#525866] max-w-xs">
                    Explore ready-to-ship 3D prints or request a custom creation.
                  </p>
                  <Link
                    to="/shop"
                    onClick={() => setCartOpen(false)}
                    className="mt-6 px-5 py-2.5 bg-[#111318] text-white text-sm font-semibold rounded-lg hover:bg-[#4f46e5] transition-colors"
                  >
                    Browse Products
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-[#eef0f4]">
                  {cart.map((item) => (
                    <li key={item.key} className="py-4 flex gap-3.5 sm:gap-4">
                      <Link
                        to={`/product/${item.slug}`}
                        onClick={() => setCartOpen(false)}
                        className="w-20 h-20 rounded-lg overflow-hidden bg-[#f6f7f9] shrink-0"
                      >
                        <SafeImage src={item.image} alt={item.name} className="w-full h-full object-cover" />
                      </Link>
                      <div className="flex-1 min-w-0 flex flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/product/${item.slug}`}
                            onClick={() => setCartOpen(false)}
                            className="text-sm font-semibold text-[#111318] hover:text-[#4f46e5] line-clamp-1"
                          >
                            {item.name}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.key)}
                            aria-label={`Remove ${item.name}`}
                            className="text-[#6b7280] hover:text-red-600 transition-colors p-0.5 shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-xs text-[#525866] mt-0.5 truncate">
                          {item.selectedColor} · {item.selectedSize}
                        </p>
                        <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center border border-[#e4e7ec] rounded-lg">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.key, item.quantity - 1)}
                              aria-label="Decrease quantity"
                              className="p-1.5 text-[#111318] hover:bg-[#f6f7f9]"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 text-xs font-mono tabular-nums">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.key, item.quantity + 1)}
                              aria-label="Increase quantity"
                              disabled={item.quantity >= item.stock}
                              className="p-1.5 text-[#111318] hover:bg-[#f6f7f9] disabled:opacity-40"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="font-mono text-sm font-semibold text-[#111318] tabular-nums">
                            {formatINR(item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {cart.length > 0 && (
              <div className="px-5 sm:px-6 py-4 border-t border-[#e4e7ec] bg-white space-y-3.5 shrink-0">
                {/* Inline Coupon Box */}
                <div className="space-y-2">
                  {appliedCoupon ? (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs">
                      <span className="font-semibold text-emerald-800">
                        {appliedCoupon.code} applied · You save{' '}
                        <span className="font-mono">{formatINR(discount)}</span>
                      </span>
                      <button
                        type="button"
                        onClick={clearCoupon}
                        className="text-emerald-700 font-semibold underline shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Tag className="w-3.5 h-3.5 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={couponInput}
                            onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                            placeholder="Coupon code"
                            className="w-full pl-8 pr-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-xs font-mono focus:bg-white focus:border-[#4f46e5] outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={applying}
                          onClick={() => void handleApplyCoupon()}
                          className="px-3.5 py-2 bg-[#111318] hover:bg-[#4f46e5] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                        >
                          {applying ? '...' : 'Apply'}
                        </button>
                      </div>
                      {offers.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {offers.slice(0, 2).map((off) => (
                            <button
                              key={off.id}
                              type="button"
                              onClick={() => void handleApplyCoupon(off.couponCode)}
                              className="text-[11px] font-medium text-[#4f46e5] bg-[#eef2ff] hover:bg-[#e0e7ff] px-2.5 py-1 rounded-md transition-colors"
                            >
                              Apply {off.couponCode} (
                              {off.discountType === 'percentage' ? `${off.discountValue}% off` : `₹${off.discountValue} off`})
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Clear Subtracted Price Breakdown */}
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#525866]">
                    <span>Subtotal</span>
                    <span className="font-mono text-[#111318] tabular-nums">{formatINR(cartSubtotal)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-medium">
                      <span>Coupon Discount ({appliedCoupon?.code})</span>
                      <span className="font-mono tabular-nums">− {formatINR(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#525866]">
                    <span>Shipping</span>
                    <span className="font-mono text-[#111318] tabular-nums">
                      {shipping === 0 ? 'Free' : formatINR(shipping)}
                    </span>
                  </div>
                  <div className="flex justify-between items-baseline pt-2 border-t border-[#eef0f4] text-base font-bold text-[#111318]">
                    <span>Total Payable</span>
                    <div className="flex items-baseline gap-2 font-mono tabular-nums">
                      {discount > 0 && (
                        <span className="text-xs font-normal text-[#6b7280] line-through">
                          {formatINR(originalTotal)}
                        </span>
                      )}
                      <span>{formatINR(finalTotal)}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={goCheckout}
                    className="w-full py-3 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold rounded-lg transition-colors"
                  >
                    Checkout · {formatINR(finalTotal)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCartOpen(false)}
                    className="w-full py-2 text-[#525866] hover:text-[#111318] text-xs font-medium transition-colors"
                  >
                    Continue Shopping
                  </button>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
