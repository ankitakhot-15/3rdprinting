import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronRight,
  Heart,
  Home,
  Info,
  Menu,
  Package,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../utils/format';
import { SafeImage } from './SafeImage';

export function Navbar() {
  const { banners, products, cartCount, setCartOpen, wishlist } = useStore();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 60);
    }
  }, [searchOpen]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.slice(0, 4);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.categoryName || '').toLowerCase().includes(q) ||
          p.material.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [products, query]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    setSearchOpen(false);
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const navLinks = [
    { label: 'Shop', to: '/shop', icon: ShoppingBag },
    { label: 'Custom 3D', to: '/custom-product', icon: Sparkles },
    { label: 'Offers', to: '/offers', icon: Tag },
    { label: 'Track Order', to: '/track-order', icon: Package },
    { label: 'About', to: '/about', icon: Info },
  ];

  // Portal ensures backdrop-blur on <header> never traps fixed-position drawers
  const mobileDrawer = createPortal(
    <AnimatePresence>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-[70] lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-[290px] max-w-[85vw] h-[100dvh] bg-white shadow-2xl flex flex-col overflow-y-auto"
          >
            <div className="px-5 h-16 border-b border-[#e4e7ec] flex items-center justify-between shrink-0">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="font-display text-xl font-extrabold tracking-tight text-[#111318] flex items-center gap-2"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 2L21 7V17L12 22L3 17V7L12 2Z" stroke="#111318" strokeWidth="2" />
                  <path d="M12 22V12M12 12L21 7M12 12L3 7" stroke="#4f46e5" strokeWidth="2" />
                </svg>
                <span>
                  3D <span className="text-[#4f46e5]">FARM</span>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="p-2 -mr-2 text-[#525866] hover:text-[#111318] hover:bg-[#f6f7f9] rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 px-3 py-4 space-y-1">
              <Link
                to="/"
                className={`flex items-center justify-between px-3 py-3 rounded-xl text-[15px] font-medium transition-colors ${
                  location.pathname === '/'
                    ? 'bg-[#eef2ff] text-[#4f46e5]'
                    : 'text-[#111318] hover:bg-[#f6f7f9]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Home className="w-4 h-4" />
                  Home
                </span>
                <ChevronRight className="w-4 h-4 opacity-40" />
              </Link>

              {navLinks.map((link) => {
                const Icon = link.icon;
                const active = location.pathname === link.to;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    className={`flex items-center justify-between px-3 py-3 rounded-xl text-[15px] font-medium transition-colors ${
                      active ? 'bg-[#eef2ff] text-[#4f46e5]' : 'text-[#111318] hover:bg-[#f6f7f9]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      {link.label}
                    </span>
                    <ChevronRight className="w-4 h-4 opacity-40" />
                  </Link>
                );
              })}

              <div className="my-3 border-t border-[#e4e7ec]" />

              <Link
                to="/account"
                className={`flex items-center justify-between px-3 py-3 rounded-xl text-[15px] font-medium transition-colors ${
                  location.pathname === '/account'
                    ? 'bg-[#eef2ff] text-[#4f46e5]'
                    : 'text-[#111318] hover:bg-[#f6f7f9]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <UserIcon className="w-4 h-4" />
                  My Account
                </span>
                <ChevronRight className="w-4 h-4 opacity-40" />
              </Link>

              <Link
                to="/account?tab=wishlist"
                className="flex items-center justify-between px-3 py-3 rounded-xl text-[15px] font-medium text-[#111318] hover:bg-[#f6f7f9] transition-colors"
              >
                <span className="flex items-center gap-3">
                  <Heart className="w-4 h-4" />
                  Wishlist
                </span>
                <span className="font-mono text-xs text-[#525866] tabular-nums">{wishlist.length}</span>
              </Link>
            </nav>

            <div className="p-4 border-t border-[#e4e7ec] bg-[#f6f7f9] shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setCartOpen(true);
                }}
                className="w-full py-3 px-4 bg-[#111318] hover:bg-[#4f46e5] text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                Open Bag ({cartCount})
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#e4e7ec]">
        {banners.announcementActive && banners.announcementText && !bannerDismissed && (
          <div className="bg-[#111318] text-white text-[11px] sm:text-xs min-h-[32px] px-4 py-1.5 flex items-center justify-center relative">
            <p className="truncate pr-7 text-center tracking-wide font-medium max-w-full">
              {banners.announcementText}
            </p>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss announcement"
              className="absolute right-2 sm:right-3 p-1 text-white/70 hover:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-6">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 text-[#111318] hover:text-[#4f46e5] hover:bg-[#f6f7f9] rounded-lg transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link
              to="/"
              className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#111318] whitespace-nowrap shrink-0 flex items-center gap-2"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                <path d="M12 2L21 7V17L12 22L3 17V7L12 2Z" stroke="#111318" strokeWidth="2" />
                <path d="M12 22V12M12 12L21 7M12 12L3 7" stroke="#4f46e5" strokeWidth="2" />
              </svg>
              <span>
                3D <span className="text-[#4f46e5]">FARM</span>
              </span>
            </Link>
          </div>

          {/* Zone 2: Clean single-line navigation */}
          <nav className="hidden lg:flex items-center gap-8 text-sm font-medium text-[#525866]" aria-label="Primary">
            {navLinks.map((link) => {
              const active = location.pathname === link.to;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                    active
                      ? 'text-[#111318] border-[#4f46e5]'
                      : 'border-transparent hover:text-[#111318] hover:border-[#d1d5db]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Utility & Primary Bag Action */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Search products"
              className="p-2.5 text-[#111318] hover:text-[#4f46e5] transition-colors rounded-lg hover:bg-[#f6f7f9]"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            <Link
              to="/account?tab=wishlist"
              aria-label="Wishlist"
              className="hidden sm:inline-flex relative p-2.5 text-[#111318] hover:text-[#4f46e5] transition-colors rounded-lg hover:bg-[#f6f7f9]"
            >
              <Heart className="w-[18px] h-[18px]" />
              {wishlist.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#111318] text-white text-[10px] font-mono flex items-center justify-center tabular-nums">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <Link
              to="/account"
              aria-label="Customer Account"
              className="p-2.5 text-[#111318] hover:text-[#4f46e5] transition-colors rounded-lg hover:bg-[#f6f7f9]"
            >
              <UserIcon className="w-[18px] h-[18px]" />
            </Link>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label="Open shopping bag"
              className="relative inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold text-white bg-[#111318] hover:bg-[#4f46e5] transition-colors rounded-lg whitespace-nowrap shrink-0 ml-1"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="font-mono text-xs tabular-nums">{cartCount}</span>
            </button>
          </div>
        </div>

        {/* Expandable Search Panel with Suggestions */}
        {searchOpen && (
          <div className="border-t border-[#e4e7ec] bg-white shadow-lg">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4">
              <form onSubmit={handleSearchSubmit} className="relative flex items-center gap-2">
                <Search className="w-4 h-4 text-[#6b7280] absolute left-3.5 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search lamps, planters, desk systems, materials..."
                  className="w-full min-w-0 pl-10 pr-4 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm text-[#111318] placeholder:text-[#6b7280] focus:bg-white focus:border-[#4f46e5] outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 bg-[#4f46e5] text-white text-sm font-semibold rounded-lg hover:bg-[#4338ca] transition-colors whitespace-nowrap shrink-0"
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="p-2.5 text-[#525866] hover:text-[#111318] shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>

              {suggestions.length > 0 && (
                <div className="mt-3 divide-y divide-[#eef0f4]">
                  {suggestions.map((item) => (
                    <Link
                      key={item.id}
                      to={`/product/${item.slug}`}
                      onClick={() => setSearchOpen(false)}
                      className="flex items-center gap-3 py-2.5 px-1 hover:bg-[#f6f7f9] rounded-lg transition-colors"
                    >
                      <SafeImage
                        src={item.images[0]}
                        alt={item.name}
                        className="w-11 h-11 rounded-md object-cover shrink-0 bg-[#f6f7f9]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#111318] truncate">{item.name}</p>
                        <p className="text-xs text-[#525866] truncate">
                          {item.categoryName} · {item.material}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-medium text-[#111318] tabular-nums shrink-0">
                        {formatINR(item.sellingPrice)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {mobileDrawer}
    </>
  );
}
