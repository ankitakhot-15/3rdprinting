import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Copy, Home, MessageCircle, Phone, Search, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api, extractErrorMessage } from '../services/api';
import type { Order } from '../types';
import { buildWhatsappLink, formatDate, formatINR, formatWhatsappDisplay } from '../utils/format';
import { SafeImage } from '../components/SafeImage';

export function OffersPage() {
  const { offers, showToast } = useStore();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const copyCode = (code: string) => {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    showToast(`Copied coupon code ${code}.`);
    window.setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111318]">
        Active Offers & Coupons
      </h1>
      <p className="mt-2 text-sm text-[#525866]">Apply codes during checkout or in your bag to claim studio discounts.</p>

      {offers.length === 0 ? (
        <div className="mt-10 p-12 text-center bg-[#f6f7f9] rounded-2xl">
          <p className="font-display text-lg font-semibold text-[#111318]">No promotional codes active right now</p>
          <Link to="/shop" className="mt-4 inline-block text-sm font-semibold text-[#4f46e5] hover:underline">
            Explore regular catalog
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          {offers.map((offer) => (
            <div key={offer.id} className="p-6 rounded-2xl border border-[#e4e7ec] bg-white flex flex-col justify-between shadow-sm hover:border-[#4f46e5]/40 transition-colors">
              <div>
                <p className="font-mono text-xs text-[#4f46e5] font-semibold">
                  {offer.discountType === 'percentage' ? `${offer.discountValue}% OFF` : `₹${offer.discountValue} OFF`}
                </p>
                <h2 className="mt-2 font-display text-xl font-bold text-[#111318]">{offer.title}</h2>
                <p className="mt-2 text-sm text-[#525866] leading-relaxed">{offer.description}</p>
                <p className="mt-4 text-xs text-[#525866]">
                  Min purchase: ₹{offer.minPurchase} · Expires {offer.expiryDate || 'TBD'}
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#eef0f4] flex items-center justify-between gap-3">
                <span className="font-mono text-sm font-bold tracking-wider text-[#111318]">{offer.couponCode}</span>
                <button
                  type="button"
                  onClick={() => copyCode(offer.couponCode)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111318] hover:bg-[#4f46e5] text-white text-xs font-semibold rounded-lg transition-colors"
                >
                  {copiedCode === offer.couponCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedCode === offer.couponCode ? 'Copied' : 'Copy Code'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

const PROGRESS_STAGES = [
  { key: 'placed', label: 'Placed', statuses: ['Pending', 'Confirmed', 'Printing', 'Quality Check', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'] },
  { key: 'printing', label: 'Printing', statuses: ['Printing', 'Quality Check', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'] },
  { key: 'shipped', label: 'Shipped', statuses: ['Shipped', 'Out for Delivery', 'Delivered'] },
  { key: 'delivered', label: 'Delivered', statuses: ['Delivered'] },
];

function OrderTrackCard({ order, studioPhone }: { order: Order; studioPhone: string }) {
  const { showToast } = useStore();
  const [copied, setCopied] = useState(false);

  const copyId = () => {
    void navigator.clipboard?.writeText(order.id);
    setCopied(true);
    showToast(`Copied Order ID ${order.id}`);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="p-6 sm:p-8 rounded-2xl border border-[#e4e7ec] bg-white shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#eef0f4]">
        <div>
          <p className="text-xs text-[#525866]">Order ID</p>
          <div className="flex items-center gap-2 mt-0.5">
            <h2 className="font-mono text-lg sm:text-xl font-bold text-[#111318]">{order.id}</h2>
            <button
              type="button"
              onClick={copyId}
              aria-label="Copy Order ID"
              className="p-1 text-[#6b7280] hover:text-[#111318]"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
          {order.createdAt && <p className="text-xs text-[#6b7280] mt-0.5">Placed {formatDate(order.createdAt)}</p>}
        </div>
        <div className="text-left sm:text-right">
          <p className="text-xs text-[#525866]">Current Status</p>
          <p className="text-base font-bold text-[#4f46e5]">{order.status}</p>
          <p className="text-xs text-[#525866] mt-0.5">Payment: <strong className="text-[#111318]">{order.paymentStatus}</strong></p>
        </div>
      </div>

      {/* Visual Progress Bar */}
      {order.status !== 'Cancelled' && (
        <div className="grid grid-cols-4 gap-2">
          {PROGRESS_STAGES.map((stage) => {
            const done = stage.statuses.includes(order.status);
            return (
              <div key={stage.key} className="text-center">
                <div className={`h-1.5 rounded-full ${done ? 'bg-[#4f46e5]' : 'bg-[#eef0f4]'}`} />
                <p className={`mt-2 text-[11px] font-semibold ${done ? 'text-[#111318]' : 'text-[#9ca3af]'}`}>
                  {stage.label}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Meta & Items */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
        {order.total !== undefined && (
          <div>
            <p className="text-xs text-[#525866]">Total Amount</p>
            <p className="font-mono font-bold text-[#111318] tabular-nums">{formatINR(order.total)}</p>
          </div>
        )}
        {order.shippingAddress?.city && (
          <div>
            <p className="text-xs text-[#525866]">Delivery To</p>
            <p className="font-semibold text-[#111318]">
              {order.shippingAddress.city}{order.shippingAddress.state ? `, ${order.shippingAddress.state}` : ''}
            </p>
          </div>
        )}
        {order.trackingNumber && (
          <div className="col-span-2 sm:col-span-1">
            <p className="text-xs text-[#525866]">Courier Tracking</p>
            <p className="font-mono text-xs font-semibold text-[#111318] break-all">
              {order.trackingCarrier ? `${order.trackingCarrier} · ` : ''}{order.trackingNumber}
            </p>
          </div>
        )}
      </div>

      {order.items && order.items.length > 0 && (
        <ul className="divide-y divide-[#eef0f4] border-t border-[#eef0f4] pt-2 text-sm">
          {order.items.map((item, i) => (
            <li key={i} className="py-2.5 flex items-center gap-3">
              {item.image && (
                <SafeImage src={item.image} alt={item.name} className="w-11 h-11 rounded-lg object-cover bg-[#f6f7f9] shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-medium text-[#111318] truncate">{item.name}</p>
                <p className="text-xs text-[#525866]">Qty {item.quantity}{item.selectedColor ? ` · ${item.selectedColor}` : ''}</p>
              </div>
              <span className="font-mono text-xs font-semibold text-[#111318] tabular-nums">
                {formatINR(item.unitPrice * item.quantity)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Status Timeline */}
      {order.statusHistory && order.statusHistory.length > 0 && (
        <ol className="space-y-3 pt-4 border-t border-[#eef0f4]">
          {order.statusHistory.map((step, i) => (
            <li key={i} className="flex justify-between gap-4 text-sm">
              <div className="flex items-start gap-2.5">
                <span className="mt-1.5 w-2 h-2 rounded-full bg-[#4f46e5] shrink-0" />
                <div>
                  <p className="font-semibold text-[#111318]">{step.status}</p>
                  <p className="text-xs text-[#525866]">{step.note}</p>
                </div>
              </div>
              <span className="font-mono text-xs text-[#525866] shrink-0">{formatDate(step.at)}</span>
            </li>
          ))}
        </ol>
      )}

      <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#eef0f4]">
        <a
          href={buildWhatsappLink(studioPhone, `Hi 3D FARM, please share an update on order ${order.id}.`)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
        >
          <MessageCircle className="w-4 h-4" />
          Ask on WhatsApp ({formatWhatsappDisplay(studioPhone)})
        </a>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#525866] hover:text-[#111318]"
        >
          <Home className="w-3.5 h-3.5" />
          Back to Home
        </Link>
      </div>
    </div>
  );
}

export function TrackOrderPage() {
  const { showToast, settings } = useStore();
  const [searchParams] = useSearchParams();
  const initialOrderId = searchParams.get('orderId') || '';

  const [mode, setMode] = useState<'phone' | 'orderId'>(initialOrderId ? 'orderId' : 'phone');
  const [phone, setPhone] = useState('');
  const [orderId, setOrderId] = useState(initialOrderId);
  const [verifyValue, setVerifyValue] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  const trackByOrderId = async (targetId: string, contact?: string) => {
    const cleanId = targetId.trim();
    if (!cleanId) return;
    setLoading(true);
    setSearched(true);
    try {
      const trimmed = (contact || '').trim();
      const params: Record<string, string> = {};
      if (trimmed) {
        if (trimmed.includes('@')) params.email = trimmed;
        else params.phone = trimmed;
      }
      const res = await api.get(`/orders/track/${encodeURIComponent(cleanId)}`, { params });
      setOrders(res.data.order ? [res.data.order] : []);
    } catch (err) {
      setOrders([]);
      showToast(extractErrorMessage(err, 'Order not found.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderId) {
      void trackByOrderId(initialOrderId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOrderId]);

  const handlePhoneTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      showToast('Enter a valid 10-digit mobile number.', 'error');
      return;
    }
    setLoading(true);
    setSearched(true);
    try {
      const res = await api.get('/orders/track-by-phone', { params: { phone: phone.trim() } });
      setOrders(res.data.orders || []);
    } catch (err) {
      setOrders([]);
      showToast(extractErrorMessage(err, 'No orders found for this mobile number.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleOrderIdTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    await trackByOrderId(orderId, verifyValue);
  };

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#4f46e5] mb-2">
        <Truck className="w-4 h-4" />
        Live Order Tracking
      </div>
      <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111318]">Track Your Order</h1>
      <p className="mt-2 text-sm text-[#525866]">
        Check production, printing, and delivery progress using your mobile number or 3D FARM Order ID.
      </p>

      {/* Mode Switcher */}
      <div className="mt-8 inline-flex p-1 bg-[#f6f7f9] rounded-xl border border-[#eef0f4]">
        <button
          type="button"
          onClick={() => {
            setMode('phone');
            setSearched(false);
            setOrders([]);
          }}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
            mode === 'phone' ? 'bg-white text-[#111318] shadow-sm' : 'text-[#525866] hover:text-[#111318]'
          }`}
        >
          <Phone className="w-3.5 h-3.5" />
          By Mobile Number
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('orderId');
            setSearched(false);
            setOrders([]);
          }}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
            mode === 'orderId' ? 'bg-white text-[#111318] shadow-sm' : 'text-[#525866] hover:text-[#111318]'
          }`}
        >
          <Search className="w-3.5 h-3.5" />
          By Order ID
        </button>
      </div>

      {mode === 'phone' ? (
        <form onSubmit={handlePhoneTrack} className="mt-4 p-5 sm:p-6 rounded-2xl border border-[#e4e7ec] bg-white shadow-sm flex flex-col sm:flex-row gap-3">
          <input
            required
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Enter 10-digit mobile number (e.g., 9876543210)"
            className="flex-1 px-4 py-3 bg-[#f6f7f9] border border-[#e4e7ec] rounded-xl text-sm font-mono focus:bg-white focus:border-[#4f46e5] outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {loading ? 'Searching...' : 'Find Orders'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleOrderIdTrack} className="mt-4 p-5 sm:p-6 rounded-2xl border border-[#e4e7ec] bg-white shadow-sm grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            required
            type="text"
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            placeholder="Order ID (e.g., 3DF-26A1B2C3)"
            className="sm:col-span-5 px-4 py-3 bg-[#f6f7f9] border border-[#e4e7ec] rounded-xl text-sm font-mono focus:bg-white focus:border-[#4f46e5] outline-none"
          />
          <input
            type="text"
            value={verifyValue}
            onChange={(e) => setVerifyValue(e.target.value)}
            placeholder="Mobile or email (optional)"
            className="sm:col-span-5 px-4 py-3 bg-[#f6f7f9] border border-[#e4e7ec] rounded-xl text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-2 py-3 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50"
          >
            {loading ? '...' : 'Track'}
          </button>
        </form>
      )}

      <div className="mt-8 space-y-6">
        {orders.map((ord) => (
          <OrderTrackCard key={ord.id} order={ord} studioPhone={settings.whatsappNumber || '917219842734'} />
        ))}
        {searched && !loading && orders.length === 0 && (
          <div className="p-10 text-center rounded-2xl bg-[#f6f7f9] border border-[#e4e7ec]">
            <p className="font-display text-lg font-semibold text-[#111318]">No matching orders found</p>
            <p className="mt-1 text-sm text-[#525866]">
              Double-check your {mode === 'phone' ? '10-digit mobile number' : 'Order ID'} or chat with us on WhatsApp ({formatWhatsappDisplay(settings.whatsappNumber)}).
            </p>
          </div>
        )}
      </div>
    </main>
  );
}

export function AboutPage() {
  const { banners, settings } = useStore();
  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <div>
        <p className="text-sm font-medium text-[#4f46e5]">About 3D FARM</p>
        <h1 className="mt-2 font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#111318]">
          {banners.aboutHeading}
        </h1>
        <p className="mt-5 text-base sm:text-lg text-[#525866] leading-relaxed max-w-3xl">{banners.aboutBody}</p>
      </div>
      <div className="pt-8 border-t border-[#e4e7ec] grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
        <div>
          <h2 className="font-semibold text-[#111318]">Contact</h2>
          <p className="mt-2 text-[#525866]">{settings.email}</p>
          <p className="font-mono text-[#525866] mt-1">{formatWhatsappDisplay(settings.whatsappNumber)}</p>
        </div>
        <div>
          <h2 className="font-semibold text-[#111318]">Studio Dispatch</h2>
          <p className="mt-2 text-[#525866]">{settings.address}</p>
        </div>
        <div>
          <h2 className="font-semibold text-[#111318]">Social</h2>
          <a
            href={settings.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block text-[#4f46e5] font-medium hover:underline"
          >
            Instagram @_3d_farm_
          </a>
        </div>
      </div>
    </main>
  );
}

export function PoliciesPage() {
  const { settings } = useStore();
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111318]">Store Policies</h1>
      <div className="space-y-8 divide-y divide-[#e4e7ec]">
        <section className="pt-0">
          <h2 className="font-display text-xl font-bold text-[#111318]">Shipping & Dispatch</h2>
          <p className="mt-2 text-sm text-[#525866] leading-relaxed">{settings.shippingPolicy}</p>
        </section>
        <section className="pt-8">
          <h2 className="font-display text-xl font-bold text-[#111318]">Replacements & Refunds</h2>
          <p className="mt-2 text-sm text-[#525866] leading-relaxed">{settings.refundPolicy}</p>
        </section>
        <section className="pt-8">
          <h2 className="font-display text-xl font-bold text-[#111318]">Privacy & Payment Security</h2>
          <p className="mt-2 text-sm text-[#525866] leading-relaxed">{settings.privacyPolicy}</p>
        </section>
      </div>
    </main>
  );
}
