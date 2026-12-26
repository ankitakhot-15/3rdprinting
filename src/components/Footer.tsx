import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Instagram, MessageCircle } from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import { useStore } from '../context/StoreContext';
import { buildWhatsappLink, formatWhatsappDisplay } from '../utils/format';

export function Footer() {
  const { settings, showToast } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      await api.post('/newsletter', { email: email.trim() });
      setEmail('');
      showToast('You are subscribed to 3D FARM studio updates.');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const waUrl = buildWhatsappLink(
    settings.whatsappNumber,
    'Hello 3D FARM! I would like to inquire about your 3D-printed products.'
  );

  return (
    <footer className="bg-[#f6f7f9] border-t border-[#e4e7ec] text-[#111318]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          <div className="lg:col-span-4">
            <Link to="/" className="font-display text-2xl font-extrabold tracking-tight inline-flex items-center gap-2">
              <span>
                3D <span className="text-[#4f46e5]">FARM</span>
              </span>
            </Link>
            <p className="mt-4 text-sm text-[#525866] leading-relaxed max-w-xs">
              Modern 3D-printed objects, lighting, desk hardware, and custom additive manufacturing crafted for homes, creators, and engineering teams.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#111318] hover:text-[#4f46e5] transition-colors"
              >
                <Instagram className="w-4 h-4" />
                <span>@_3d_farm_</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#111318] hover:text-[#4f46e5] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-sm font-semibold text-[#111318] mb-4">Explore</h3>
            <ul className="space-y-2.5 text-sm text-[#525866]">
              <li><Link to="/shop" className="hover:text-[#111318] transition-colors">All Products</Link></li>
              <li><Link to="/custom-product" className="hover:text-[#111318] transition-colors">Custom 3D Studio</Link></li>
              <li><Link to="/offers" className="hover:text-[#111318] transition-colors">Offers & Coupons</Link></li>
              <li><Link to="/track-order" className="hover:text-[#111318] transition-colors">Track Order</Link></li>
              <li><Link to="/about" className="hover:text-[#111318] transition-colors">About 3D FARM</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-sm font-semibold text-[#111318] mb-4">Support</h3>
            <ul className="space-y-2.5 text-sm text-[#525866]">
              <li><Link to="/account" className="hover:text-[#111318] transition-colors">My Account</Link></li>
              <li><Link to="/policies" className="hover:text-[#111318] transition-colors">Shipping & Returns</Link></li>
              <li><a href={`mailto:${settings.email}`} className="hover:text-[#111318] transition-colors break-all">{settings.email}</a></li>
              <li>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-xs tabular-nums hover:text-[#111318] transition-colors"
                >
                  {formatWhatsappDisplay(settings.whatsappNumber)}
                </a>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-4">
            <h3 className="text-sm font-semibold text-[#111318] mb-2">Studio Dispatches</h3>
            <p className="text-sm text-[#525866] mb-4">Get notified when new 3D designs and seasonal offers drop.</p>
            <form onSubmit={handleNewsletter} className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="flex-1 min-w-0 px-3.5 py-2.5 bg-white border border-[#e4e7ec] rounded-lg text-sm text-[#111318] placeholder:text-[#6b7280] focus:border-[#4f46e5] outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 bg-[#111318] text-white text-sm font-semibold rounded-lg hover:bg-[#4f46e5] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {submitting ? 'Joining...' : 'Subscribe'}
              </button>
            </form>
          </div>
        </div>

        <div className="mt-14 pt-6 border-t border-[#e4e7ec] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#525866]">
          <p>© {new Date().getFullYear()} {settings.storeName}. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <span>{settings.address}</span>
            <Link to="/admin/login" className="font-medium text-[#525866] hover:text-[#111318] transition-colors">
              Admin Panel
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
