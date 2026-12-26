import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck, Tag, X } from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import { useStore } from '../context/StoreContext';
import type { Order } from '../types';
import { formatINR } from '../utils/format';
import { SafeImage } from '../components/SafeImage';
import { INDIA_STATES, getCitiesForState } from '../data/indiaLocations';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CheckoutPage() {
  const {
    cart,
    cartSubtotal,
    offers,
    appliedCoupon,
    applyCoupon,
    clearCoupon,
    settings,
    user,
    paymentMode,
    clearCart,
    refreshCatalog,
    showToast,
  } = useStore();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    email: user?.email || '',
    address: '',
    state: 'Maharashtra',
    city: 'Pune',
    pincode: '',
    notes: '',
  });
  const [customCity, setCustomCity] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);

  const [sandboxModal, setSandboxModal] = useState<{
    order: Order;
    razorpayOrderId: string;
    amount: number;
  } | null>(null);
  const [verifyingSandbox, setVerifyingSandbox] = useState(false);

  const citiesForSelectedState = getCitiesForState(form.state);
  const discount = appliedCoupon?.discount || 0;
  const afterDiscount = Math.max(0, cartSubtotal - discount);
  const shipping = cart.length === 0 ? 0 : afterDiscount >= settings.freeShippingThreshold ? 0 : settings.shippingCharge;
  const originalShipping = cartSubtotal >= settings.freeShippingThreshold ? 0 : settings.shippingCharge;
  const originalTotal = cartSubtotal + originalShipping;
  const finalTotal = afterDiscount + shipping;

  const update = (field: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleStateChange = (nextState: string) => {
    const cities = getCitiesForState(nextState);
    setForm((prev) => ({
      ...prev,
      state: nextState,
      city: cities[0] || '__other__',
    }));
    setCustomCity('');
  };

  const handleApplyCoupon = async (code?: string) => {
    const target = (code ?? couponInput).trim();
    if (!target || cart.length === 0) return;
    setCouponLoading(true);
    const ok = await applyCoupon(target);
    if (ok) setCouponInput('');
    setCouponLoading(false);
  };

  const resolvedCity = form.city === '__other__' ? customCity.trim() : form.city;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      showToast('Your shopping bag is empty.', 'error');
      return;
    }
    if (!form.state || !resolvedCity) {
      showToast('Please select both state and city.', 'error');
      return;
    }
    setPlacingOrder(true);
    try {
      const orderRes = await api.post('/orders', {
        items: cart.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          selectedColor: i.selectedColor,
          selectedSize: i.selectedSize,
        })),
        couponCode: appliedCoupon?.code,
        paymentMethod,
        shippingAddress: { ...form, city: resolvedCity },
      });
      const createdOrder = orderRes.data.order as Order;

      if (paymentMethod === 'cod') {
        clearCart();
        void refreshCatalog();
        showToast(`Order placed successfully! Order ID: ${createdOrder.id}`);
        navigate(`/order-confirmation/${createdOrder.id}`, { state: { order: createdOrder } });
        return;
      }

      const payRes = await api.post('/payments/create-order', { orderId: createdOrder.id });
      const { mode, keyId, razorpayOrderId, amount, currency } = payRes.data as {
        mode: 'live' | 'sandbox';
        keyId: string;
        razorpayOrderId: string;
        amount: number;
        currency: string;
      };

      if (mode === 'live') {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          showToast('Razorpay checkout script failed to load.', 'error');
          return;
        }
        const rzp = new window.Razorpay({
          key: keyId,
          amount,
          currency,
          name: settings.storeName,
          description: `Order ${createdOrder.id}`,
          order_id: razorpayOrderId,
          prefill: {
            name: form.fullName,
            email: form.email,
            contact: form.phone,
          },
          theme: { color: '#4f46e5' },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              const verifyRes = await api.post('/payments/verify', {
                orderId: createdOrder.id,
                ...response,
              });
              clearCart();
              void refreshCatalog();
              showToast(`Payment successful! Order ID: ${createdOrder.id}`);
              navigate(`/order-confirmation/${createdOrder.id}`, { state: { order: verifyRes.data.order } });
            } catch (verifyErr) {
              showToast(extractErrorMessage(verifyErr, 'Payment verification failed.'), 'error');
            }
          },
        });
        rzp.open();
      } else {
        setSandboxModal({ order: createdOrder, razorpayOrderId, amount });
      }
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setPlacingOrder(false);
    }
  };

  const confirmSandboxPayment = async () => {
    if (!sandboxModal) return;
    setVerifyingSandbox(true);
    try {
      const verifyRes = await api.post('/payments/verify', {
        orderId: sandboxModal.order.id,
        razorpay_order_id: sandboxModal.razorpayOrderId,
        sandboxConfirm: true,
      });
      setSandboxModal(null);
      clearCart();
      void refreshCatalog();
      showToast(`Payment successful! Order ID: ${sandboxModal.order.id}`);
      navigate(`/order-confirmation/${sandboxModal.order.id}`, { state: { order: verifyRes.data.order } });
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setVerifyingSandbox(false);
    }
  };

  if (cart.length === 0) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-24 text-center">
        <h1 className="font-display text-3xl font-bold text-[#111318]">Your bag is empty</h1>
        <p className="mt-2 text-sm text-[#525866]">Add products to your bag before checking out.</p>
        <Link
          to="/shop"
          className="mt-6 inline-block px-6 py-3 bg-[#111318] text-white text-sm font-semibold rounded-lg hover:bg-[#4f46e5] transition-colors"
        >
          Browse Catalogue
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14">
      <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111318] mb-8">Checkout</h1>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left: Delivery & Payment Details */}
        <div className="lg:col-span-7 space-y-6 sm:space-y-8">
          <section className="p-5 sm:p-8 rounded-2xl border border-[#e4e7ec] bg-white space-y-5">
            <h2 className="font-display text-xl font-bold text-[#111318]">Delivery Details</h2>

            {user && user.addresses.length > 0 && (
              <div className="flex flex-wrap gap-2 pb-2">
                {user.addresses.map((addr) => {
                  const stateExists = INDIA_STATES.includes(addr.state);
                  const cityList = stateExists ? getCitiesForState(addr.state) : [];
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({
                          ...prev,
                          fullName: addr.fullName,
                          phone: addr.phone,
                          address: addr.address,
                          state: stateExists ? addr.state : prev.state,
                          city: cityList.includes(addr.city) ? addr.city : '__other__',
                          pincode: addr.pincode,
                        }));
                        if (!cityList.includes(addr.city)) setCustomCity(addr.city);
                      }}
                      className="px-3 py-1.5 text-xs font-medium border border-[#e4e7ec] rounded-lg hover:border-[#4f46e5] text-[#111318] transition-colors"
                    >
                      Use saved: {addr.label} ({addr.city})
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-[#111318] block mb-1.5">Full Name *</label>
                <input
                  required
                  type="text"
                  value={form.fullName}
                  onChange={(e) => update('fullName', e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#111318] block mb-1.5">Mobile Number *</label>
                <input
                  required
                  type="tel"
                  value={form.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#111318] block mb-1.5">Email Address *</label>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => update('email', e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#111318] block mb-1.5">Complete Delivery Address *</label>
              <textarea
                required
                rows={2}
                value={form.address}
                onChange={(e) => update('address', e.target.value)}
                placeholder="House/Flat no., building, street, landmark"
                className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold text-[#111318] block mb-1.5">State *</label>
                <select
                  required
                  value={form.state}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm text-[#111318] focus:bg-white focus:border-[#4f46e5] outline-none"
                >
                  <option value="">Select state</option>
                  {INDIA_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-[#111318] block mb-1.5">City *</label>
                <select
                  required
                  value={form.city}
                  onChange={(e) => update('city', e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm text-[#111318] focus:bg-white focus:border-[#4f46e5] outline-none"
                >
                  {citiesForSelectedState.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                  <option value="__other__">Other city...</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-[#111318] block mb-1.5">PIN Code *</label>
                <input
                  required
                  type="text"
                  value={form.pincode}
                  onChange={(e) => update('pincode', e.target.value)}
                  placeholder="411001"
                  className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono focus:bg-white focus:border-[#4f46e5] outline-none"
                />
              </div>
            </div>

            {form.city === '__other__' && (
              <div>
                <label className="text-xs font-semibold text-[#111318] block mb-1.5">Enter City Name *</label>
                <input
                  required
                  type="text"
                  value={customCity}
                  onChange={(e) => setCustomCity(e.target.value)}
                  placeholder="Enter your city or town"
                  className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                />
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-[#111318] block mb-1.5">Order Notes (optional)</label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => update('notes', e.target.value)}
                placeholder="Gift note, preferred delivery hours..."
                className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
              />
            </div>
          </section>

          <section className="p-5 sm:p-8 rounded-2xl border border-[#e4e7ec] bg-white space-y-4">
            <h2 className="font-display text-xl font-bold text-[#111318]">Payment Method</h2>

            <label
              className={`flex items-start gap-3.5 p-4 rounded-xl border cursor-pointer transition-colors ${
                paymentMethod === 'razorpay' ? 'border-[#4f46e5] bg-[#eef2ff]/40' : 'border-[#e4e7ec] hover:border-[#9ca3af]'
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                checked={paymentMethod === 'razorpay'}
                onChange={() => setPaymentMethod('razorpay')}
                className="mt-1 accent-[#4f46e5]"
              />
              <div className="flex-1">
                <p className="text-sm font-semibold text-[#111318]">
                  Online Payment — UPI, Cards, Net Banking & Wallets
                </p>
                <p className="text-xs text-[#525866] mt-0.5">
                  {paymentMode === 'live'
                    ? 'Secured by Razorpay with server-side signature verification.'
                    : 'Razorpay integration ready — running in sandbox verification mode until live keys are configured in environment settings.'}
                </p>
              </div>
            </label>

            {settings.codEnabled && (
              <label
                className={`flex items-start gap-3.5 p-4 rounded-xl border cursor-pointer transition-colors ${
                  paymentMethod === 'cod' ? 'border-[#4f46e5] bg-[#eef2ff]/40' : 'border-[#e4e7ec] hover:border-[#9ca3af]'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                  className="mt-1 accent-[#4f46e5]"
                />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-[#111318]">Cash on Delivery (COD)</p>
                  <p className="text-xs text-[#525866] mt-0.5">Pay directly when your 3D FARM package arrives.</p>
                </div>
              </label>
            )}
          </section>
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 p-5 sm:p-8 rounded-2xl bg-[#f6f7f9] border border-[#e4e7ec] space-y-6">
          <h2 className="font-display text-xl font-bold text-[#111318]">Order Summary</h2>

          <ul className="divide-y divide-[#e4e7ec]">
            {cart.map((item) => (
              <li key={item.key} className="py-3 flex gap-3.5 items-center">
                <SafeImage src={item.image} alt={item.name} className="w-14 h-14 rounded-lg object-cover bg-white shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#111318] truncate">{item.name}</p>
                  <p className="text-xs text-[#525866] truncate">
                    {item.selectedColor} · {item.selectedSize} · Qty {item.quantity}
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold text-[#111318] tabular-nums shrink-0">
                  {formatINR(item.unitPrice * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          {/* Coupon Box */}
          <div className="space-y-2.5">
            {appliedCoupon ? (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-800">
                    Coupon {appliedCoupon.code} Applied
                  </p>
                  <p className="text-xs text-emerald-700 mt-0.5">
                    <span className="font-mono font-semibold">{formatINR(discount)}</span> deducted from your order total
                  </p>
                </div>
                <button
                  type="button"
                  onClick={clearCoupon}
                  className="text-xs font-semibold text-emerald-800 underline shrink-0"
                >
                  Remove
                </button>
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Tag className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Coupon code (e.g. FARM10)"
                      className="w-full pl-9 pr-3 py-2.5 bg-white border border-[#e4e7ec] rounded-lg text-sm font-mono focus:border-[#4f46e5] outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={couponLoading}
                    onClick={() => void handleApplyCoupon()}
                    className="px-4 py-2.5 bg-[#111318] text-white text-xs font-semibold rounded-lg hover:bg-[#4f46e5] transition-colors whitespace-nowrap shrink-0"
                  >
                    {couponLoading ? '...' : 'Apply'}
                  </button>
                </div>
                {offers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {offers.map((off) => (
                      <button
                        key={off.id}
                        type="button"
                        onClick={() => void handleApplyCoupon(off.couponCode)}
                        className="text-[11px] font-semibold text-[#4f46e5] bg-[#eef2ff] hover:bg-[#e0e7ff] px-2.5 py-1 rounded-md transition-colors"
                      >
                        Tap to apply {off.couponCode} (
                        {off.discountType === 'percentage' ? `${off.discountValue}% off` : `₹${off.discountValue} off`})
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="pt-4 border-t border-[#e4e7ec] space-y-2 text-sm">
            <div className="flex justify-between text-[#525866]">
              <span>Subtotal</span>
              <span className="font-mono text-[#111318] tabular-nums">{formatINR(cartSubtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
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
            <div className="flex justify-between items-baseline pt-3 border-t border-[#e4e7ec] text-base font-bold text-[#111318]">
              <span>Total Payable</span>
              <div className="flex items-baseline gap-2 font-mono tabular-nums">
                {discount > 0 && (
                  <span className="text-xs font-normal text-[#6b7280] line-through">{formatINR(originalTotal)}</span>
                )}
                <span className="text-lg">{formatINR(finalTotal)}</span>
              </div>
            </div>
            {discount > 0 && (
              <p className="text-right text-xs font-semibold text-emerald-700">
                Total savings on this order: {formatINR(discount)}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={placingOrder}
            className="w-full py-3.5 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Lock className="w-4 h-4" />
            {placingOrder
              ? 'Processing...'
              : paymentMethod === 'cod'
              ? `Place COD Order · ${formatINR(finalTotal)}`
              : `Pay ${formatINR(finalTotal)} Securely`}
          </button>

          <p className="text-xs text-[#525866] flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Prices & signatures verified server-side. Card details never stored.</span>
          </p>
        </aside>
      </form>

      {/* Sandbox Razorpay Confirmation Modal */}
      {sandboxModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 sm:p-8 shadow-2xl space-y-5 relative">
            <button
              type="button"
              onClick={() => setSandboxModal(null)}
              aria-label="Cancel payment"
              className="absolute top-4 right-4 text-[#525866] hover:text-[#111318]"
            >
              <X className="w-5 h-5" />
            </button>
            <div>
              <p className="text-xs font-mono text-[#4f46e5] font-semibold">Razorpay Sandbox Verification</p>
              <h3 className="mt-1 font-display text-2xl font-bold text-[#111318]">
                {formatINR(sandboxModal.order.total || finalTotal)}
              </h3>
              <p className="mt-1 text-xs text-[#525866] font-mono">Order {sandboxModal.order.id}</p>
            </div>
            <p className="text-sm text-[#525866] leading-relaxed">
              Live Razorpay keys are not configured in this preview environment yet. Confirm below to test the full backend payment verification and order confirmation workflow.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={verifyingSandbox}
                onClick={confirmSandboxPayment}
                className="w-full py-3 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50"
              >
                {verifyingSandbox ? 'Verifying Payment...' : 'Complete Test Payment'}
              </button>
              <button
                type="button"
                onClick={() => setSandboxModal(null)}
                className="w-full py-2.5 text-sm font-medium text-[#525866] hover:text-[#111318]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
