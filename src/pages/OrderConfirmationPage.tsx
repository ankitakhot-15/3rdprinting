import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  Copy,
  Home,
  MessageCircle,
  Package,
  Truck,
} from 'lucide-react';
import { api } from '../services/api';
import { useStore } from '../context/StoreContext';
import type { Order } from '../types';
import { buildWhatsappLink, formatDate, formatINR, formatWhatsappDisplay } from '../utils/format';
import { SafeImage } from '../components/SafeImage';

export function OrderConfirmationPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const location = useLocation();
  const { settings, showToast } = useStore();
  const [order, setOrder] = useState<Order | null>((location.state as { order?: Order } | null)?.order || null);
  const [loading, setLoading] = useState(!order);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (order || !orderId) return;
    api
      .get(`/orders/track/${encodeURIComponent(orderId)}`)
      .then((res) => setOrder(res.data.order))
      .catch(() => setOrder(null))
      .finally(() => setLoading(false));
  }, [order, orderId]);

  const handleCopyId = () => {
    if (!order?.id) return;
    void navigator.clipboard?.writeText(order.id);
    setCopied(true);
    showToast(`Copied Order ID ${order.id}`);
    window.setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-24 text-center text-sm text-[#525866]">
        Loading your order receipt...
      </main>
    );
  }

  if (!order) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-full bg-[#f6f7f9] flex items-center justify-center text-[#525866]">
          <Package className="w-6 h-6" />
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111318]">Order confirmation unavailable</h1>
        <p className="text-sm text-[#525866]">
          You can look up your order anytime using your mobile number or Order ID.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/track-order"
            className="px-6 py-3 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold rounded-xl transition-colors"
          >
            Track Your Order
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-6 py-3 border border-[#e4e7ec] hover:border-[#111318] text-sm font-semibold text-[#111318] rounded-xl transition-colors"
          >
            <Home className="w-4 h-4" />
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  const isPaidOnline = order.paymentStatus === 'Paid' && order.paymentMethod !== 'cod';
  const studioWa = settings.whatsappNumber || '917219842734';
  const steps = [
    { label: 'Order Placed', done: true },
    { label: 'In Printing', done: ['Printing', 'Quality Check', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'].includes(order.status) },
    { label: 'Shipped', done: ['Shipped', 'Out for Delivery', 'Delivered'].includes(order.status) },
    { label: 'Delivered', done: order.status === 'Delivered' },
  ];

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-3xl border border-[#e4e7ec] bg-white shadow-sm overflow-hidden"
      >
        {/* Celebratory Header Banner */}
        <div className="bg-gradient-to-br from-emerald-50 via-white to-indigo-50/60 p-7 sm:p-10 text-center border-b border-[#e4e7ec]">
          <motion.div
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.08 }}
            className="w-16 h-16 mx-auto rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/20"
          >
            <CheckCircle2 className="w-9 h-9" />
          </motion.div>

          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-emerald-700">
            {isPaidOnline ? 'Payment Successful' : 'Order Placed Successfully'}
          </p>
          <h1 className="mt-1.5 font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-[#111318]">
            {isPaidOnline ? 'Thank you! Your order is confirmed' : 'Thank you for ordering with 3D FARM'}
          </h1>
          <p className="mt-2 text-sm text-[#525866] max-w-md mx-auto">
            {isPaidOnline
              ? 'We have received your payment and queued your 3D-printed items for production.'
              : 'Your Cash on Delivery order is confirmed. Pay when your parcel arrives.'}
          </p>

          {/* Prominent Copyable Order ID */}
          <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-3 px-5 py-3 rounded-2xl bg-white border border-[#e4e7ec] shadow-sm">
            <div className="text-left">
              <p className="text-[11px] font-medium text-[#525866]">Order ID</p>
              <p className="font-mono text-lg sm:text-xl font-bold text-[#111318] tracking-wide">{order.id}</p>
            </div>
            <button
              type="button"
              onClick={handleCopyId}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f6f7f9] hover:bg-[#111318] hover:text-white text-xs font-semibold text-[#111318] transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="mt-2.5 text-xs text-[#6b7280]">
            Track anytime using this Order ID or your registered mobile number.
          </p>
        </div>

        <div className="p-6 sm:p-10 space-y-8">
          {/* Progress Strip */}
          <div className="grid grid-cols-4 gap-2">
            {steps.map((step, i) => (
              <div key={step.label} className="text-center">
                <div className={`h-1.5 rounded-full ${step.done ? 'bg-[#4f46e5]' : 'bg-[#eef0f4]'}`} />
                <p className={`mt-2 text-[11px] font-semibold ${step.done ? 'text-[#111318]' : 'text-[#9ca3af]'}`}>
                  {i === 0 ? 'Confirmed' : step.label}
                </p>
              </div>
            ))}
          </div>

          {/* Purchased Items */}
          {order.items && order.items.length > 0 && (
            <div className="border-t border-[#eef0f4] pt-6">
              <h2 className="text-sm font-bold text-[#111318] mb-4">Order Summary</h2>
              <ul className="divide-y divide-[#eef0f4] text-sm">
                {order.items.map((item, idx) => (
                  <li key={idx} className="py-3 flex items-center gap-3.5">
                    {item.image && (
                      <SafeImage
                        src={item.image}
                        alt={item.name}
                        className="w-14 h-14 rounded-xl object-cover bg-[#f6f7f9] border border-[#eef0f4] shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#111318] truncate">{item.name}</p>
                      <p className="text-xs text-[#525866]">
                        Qty {item.quantity}
                        {item.selectedColor ? ` · ${item.selectedColor}` : ''}
                        {item.selectedSize ? ` · ${item.selectedSize}` : ''}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-[#111318] tabular-nums shrink-0">
                      {formatINR(item.unitPrice * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 pt-4 border-t border-[#eef0f4] space-y-2 text-sm">
                {order.discount ? (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Coupon Discount {order.couponCode ? `(${order.couponCode})` : ''}</span>
                    <span className="font-mono tabular-nums">− {formatINR(order.discount)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between text-[#525866]">
                  <span>Shipping</span>
                  <span className="font-mono tabular-nums">{order.shipping ? formatINR(order.shipping) : 'Free'}</span>
                </div>
                <div className="flex justify-between text-base sm:text-lg font-bold text-[#111318] pt-2 border-t border-[#eef0f4]">
                  <span>{isPaidOnline ? 'Total Paid' : 'Total Payable'}</span>
                  <span className="font-mono tabular-nums">{formatINR(order.total || 0)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Delivery & Payment Grid */}
          <div className="border-t border-[#eef0f4] pt-6 grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            {order.shippingAddress && (
              <div className="p-4 rounded-2xl bg-[#f6f7f9]">
                <h2 className="font-semibold text-[#111318] mb-1.5">Delivery Address</h2>
                <p className="text-[#525866] leading-relaxed text-xs sm:text-sm">
                  <strong className="text-[#111318]">{order.shippingAddress.fullName}</strong>
                  <br />
                  {order.shippingAddress.address}
                  <br />
                  {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.pincode}
                  <br />
                  <span className="font-mono">{order.shippingAddress.phone}</span>
                </p>
              </div>
            )}
            <div className="p-4 rounded-2xl bg-[#f6f7f9]">
              <h2 className="font-semibold text-[#111318] mb-1.5">Payment & Date</h2>
              <p className="text-xs sm:text-sm text-[#525866]">
                Method:{' '}
                <strong className="text-[#111318]">
                  {order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Razorpay Online'}
                </strong>
              </p>
              <p className="text-xs sm:text-sm text-[#525866] mt-1">
                Status:{' '}
                <strong className={isPaidOnline ? 'text-emerald-700' : 'text-[#4f46e5]'}>{order.paymentStatus}</strong>
              </p>
              {order.createdAt && (
                <p className="text-xs text-[#525866] mt-1">Placed: {formatDate(order.createdAt)}</p>
              )}
              {order.paymentId && <p className="font-mono text-[11px] text-[#525866] mt-1.5 break-all">Ref: {order.paymentId}</p>}
            </div>
          </div>

          {/* Primary Navigation Actions */}
          <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-[#111318] hover:bg-[#4f46e5] text-white text-sm font-semibold rounded-xl transition-colors"
            >
              <Home className="w-4 h-4" />
              Back to Home
            </Link>
            <Link
              to={`/track-order?orderId=${encodeURIComponent(order.id)}`}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#4f46e5] text-sm font-semibold rounded-xl transition-colors"
            >
              <Truck className="w-4 h-4" />
              Track Order
            </Link>
            <a
              href={buildWhatsappLink(studioWa, `Hi 3D FARM! I just placed order ${order.id}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 border border-[#e4e7ec] hover:border-emerald-600 hover:text-emerald-700 text-sm font-semibold text-[#111318] rounded-xl transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp {formatWhatsappDisplay(studioWa)}
            </a>
          </div>
        </div>
      </motion.div>
    </main>
  );
}
