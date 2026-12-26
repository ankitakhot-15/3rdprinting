import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Instagram, Layers, MessageCircle, ShieldCheck, Sparkles, Star, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';
import type { Review } from '../types';
import { buildWhatsappLink } from '../utils/format';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';

export function HomePage() {
  const { loading, products, categories, offers, banners, settings } = useStore();
  const [collectionTab, setCollectionTab] = useState<'featured' | 'bestsellers' | 'new'>('featured');
  const [reviews, setReviews] = useState<Review[]>([]);

  useEffect(() => {
    api
      .get('/reviews')
      .then((res) => setReviews((res.data?.reviews || []).slice(0, 3)))
      .catch(() => setReviews([]));
  }, []);

  const displayedProducts = (() => {
    const ordered = [...products].sort((a, b) => Number(Boolean(a.isSample)) - Number(Boolean(b.isSample)));
    if (collectionTab === 'bestsellers') return ordered.filter((p) => p.bestSeller).slice(0, 9);
    if (collectionTab === 'new') return ordered.filter((p) => p.newArrival).slice(0, 9);
    const featured = ordered.filter((p) => p.featured);
    return (featured.length > 0 ? featured : ordered).slice(0, 9);
  })();

  const hasSamples = products.some((p) => p.isSample);
  const waUrl = buildWhatsappLink(
    settings.whatsappNumber,
    'Hello 3D FARM! I would like to discuss a custom 3D printing project.'
  );

  return (
    <main>
      {/* 1. Asymmetric Editorial Hero Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 flex flex-col justify-center"
          >
            <p className="text-sm font-medium text-[#4f46e5]">3D FARM · Precision Studio</p>
            <h1
              className="mt-3 font-display font-extrabold tracking-tight text-[#111318] leading-[1.06]"
              style={{ fontSize: 'clamp(2.4rem, 4.2vw, 3.85rem)', textWrap: 'balance' }}
            >
              {banners.heroHeading}
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#525866] leading-relaxed max-w-lg">
              {banners.heroSubtitle}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#111318] hover:bg-[#4f46e5] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {banners.heroCtaPrimary}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/custom-product"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#f6f7f9] hover:bg-[#eef0f4] text-[#111318] text-sm font-semibold rounded-lg border border-[#e4e7ec] transition-colors whitespace-nowrap shrink-0"
              >
                {banners.heroCtaSecondary}
              </Link>
            </div>
            <div className="mt-8 pt-6 border-t border-[#e4e7ec] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#525866]">
              <span>PLA+ · PETG · Engineering Resin</span>
              <span aria-hidden="true">·</span>
              <span>Free delivery above ₹{settings.freeShippingThreshold}</span>
              <span aria-hidden="true">·</span>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#111318] font-medium hover:text-[#4f46e5] transition-colors"
              >
                WhatsApp +91 7219842734
              </a>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7"
          >
            <div className="relative aspect-[16/10] lg:aspect-auto lg:h-full min-h-[300px] lg:min-h-[470px] rounded-3xl overflow-hidden bg-[#f6f7f9] ring-1 ring-[#e4e7ec] shadow-xl shadow-slate-900/5">
              <SafeImage
                src={banners.heroImage}
                alt="3D FARM curated 3D-printed lighting, geometric planter, and desk organizer on travertine"
                className="w-full h-full object-cover"
              />
            </div>
          </motion.div>
        </div>

        {/* Studio Assurance Strip */}
        <div className="mt-10 lg:mt-14 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            { icon: Layers, title: 'Fine Layer Precision', sub: 'Calibrated studio printers' },
            { icon: Sparkles, title: 'Custom 3D Orders', sub: 'Direct WhatsApp quotes' },
            { icon: ShieldCheck, title: 'Secure Payments', sub: 'Verified checkout & COD' },
            { icon: Truck, title: 'Pan-India Shipping', sub: `Free over ₹${settings.freeShippingThreshold}` },
          ].map(({ icon: Icon, title, sub }) => (
            <div
              key={title}
              className="flex items-center gap-3 p-4 rounded-2xl bg-[#f6f7f9]/80 border border-[#e4e7ec]/80"
            >
              <div className="w-9 h-9 rounded-xl bg-white border border-[#e4e7ec] text-[#4f46e5] flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[#111318] truncate">{title}</p>
                <p className="text-[11px] text-[#525866] truncate">{sub}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Featured / Best Sellers / New Arrivals Collection */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#e4e7ec]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111318]">
              Studio Collection
            </h2>
            <p className="mt-1.5 text-sm text-[#525866]">
              Small-batch 3D prints finished by hand and packed ready for delivery.
              {hasSamples && ' Sample preview listings can be replaced anytime in the Admin Panel.'}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#f6f7f9] rounded-lg w-fit shrink-0">
            {[
              { id: 'featured', label: 'Featured' },
              { id: 'bestsellers', label: 'Best Sellers' },
              { id: 'new', label: 'New Arrivals' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCollectionTab(tab.id as 'featured' | 'bestsellers' | 'new')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  collectionTab === tab.id
                    ? 'bg-white text-[#111318] shadow-sm'
                    : 'text-[#525866] hover:text-[#111318]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="space-y-3 animate-pulse">
                <div className="aspect-[4/3] bg-[#f1f3f6] rounded-xl" />
                <div className="h-3 w-24 bg-[#f1f3f6] rounded" />
                <div className="h-5 w-48 bg-[#f1f3f6] rounded" />
                <div className="h-4 w-32 bg-[#f1f3f6] rounded" />
              </div>
            ))}
          </div>
        ) : displayedProducts.length === 0 ? (
          <div className="py-16 text-center bg-[#f6f7f9] rounded-2xl">
            <p className="font-display text-lg font-semibold text-[#111318]">No products in this view yet</p>
            <Link to="/shop" className="mt-3 inline-block text-sm font-semibold text-[#4f46e5] hover:underline">
              Browse all products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
            {displayedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        <div className="mt-10 flex justify-center">
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-6 py-3 border border-[#e4e7ec] hover:border-[#111318] rounded-lg text-sm font-semibold text-[#111318] transition-colors"
          >
            View Complete Catalogue
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* 3. Categories Strip */}
      {categories.length > 0 && (
        <section className="bg-[#f6f7f9] border-y border-[#e4e7ec]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="flex items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111318]">
                  Shop by Category
                </h2>
                <p className="mt-1 text-sm text-[#525866]">Curated collections engineered for everyday spaces.</p>
              </div>
              <Link to="/shop" className="text-sm font-semibold text-[#4f46e5] hover:underline whitespace-nowrap shrink-0">
                All categories
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/shop?category=${encodeURIComponent(cat.slug)}`}
                  className="group block bg-white rounded-2xl overflow-hidden border border-[#e4e7ec] hover:border-[#4f46e5]/50 hover:shadow-md transition-all duration-300"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-[#f1f3f6]">
                    <SafeImage
                      src={cat.image}
                      alt={cat.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-3.5">
                    <h3 className="text-sm font-semibold text-[#111318] truncate">{cat.name}</h3>
                    <p className="text-xs text-[#525866] mt-0.5 line-clamp-1">{cat.description}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. Custom Product Studio Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1">
            <p className="text-sm font-medium text-[#4f46e5]">Bespoke Additive Manufacturing</p>
            <h2
              className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111318] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {banners.customSectionTitle}
            </h2>
            <p className="mt-4 text-base text-[#525866] leading-relaxed">{banners.customSectionSubtitle}</p>

            <ol className="mt-8 space-y-4 border-t border-[#e4e7ec] pt-6">
              {[
                { num: '01', title: 'Share your concept', desc: 'Upload a sketch, photo, or reference with required dimensions and filament choice.' },
                { num: '02', title: 'Receive a WhatsApp quote', desc: 'Our studio confirms printability, finish, lead time, and transparent pricing.' },
                { num: '03', title: 'Printed, checked & dispatched', desc: 'Approved projects enter our print queue with live order status updates.' },
              ].map((step) => (
                <li key={step.num} className="flex gap-4">
                  <span className="font-mono text-xs font-semibold text-[#4f46e5] pt-1 shrink-0">{step.num}.</span>
                  <div>
                    <p className="text-sm font-semibold text-[#111318]">{step.title}</p>
                    <p className="text-sm text-[#525866] mt-0.5">{step.desc}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/custom-product"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold rounded-lg transition-colors"
              >
                Start Custom Inquiry
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3.5 border border-[#e4e7ec] hover:border-[#111318] text-[#111318] text-sm font-semibold rounded-lg transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Chat on WhatsApp
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#f6f7f9]">
              <SafeImage
                src={banners.customSectionImage}
                alt="Custom precision 3D-printed mechanical gears and architectural pavilion prototype"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. Active Offers Banner (only if live offers exist) */}
      {offers.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <div className="bg-[#111318] text-white rounded-2xl p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <p className="text-xs font-medium text-indigo-300">Active Offer · Valid until {offers[0].expiryDate}</p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight">{offers[0].title}</h2>
              <p className="mt-2 text-sm text-white/75 max-w-xl">{offers[0].description}</p>
            </div>
            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <div className="px-4 py-2.5 border border-white/25 rounded-lg font-mono text-sm tracking-wider font-semibold">
                {offers[0].couponCode}
              </div>
              <Link
                to="/shop"
                className="px-5 py-3 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                Apply at Checkout
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 6. Why Choose 3D FARM + Genuine Reviews / Instagram */}
      <section className="border-t border-[#e4e7ec] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111318] mb-10">
            Why Choose 3D FARM
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 divide-y sm:divide-y-0 sm:divide-x divide-[#e4e7ec]">
            {[
              { title: 'Clean Layer Precision', body: 'Calibrated multi-printer farm delivering crisp overhangs, matte surfaces, and tight mechanical fits.' },
              { title: 'Material Freedom', body: 'Choose PLA+, water-resistant PETG, dual-tone silk filaments, or high-detail engineering resin.' },
              { title: 'Direct Studio Support', body: 'Talk directly to the makers on WhatsApp before your custom order enters production.' },
              { title: 'Protected Pan-India Delivery', body: 'Shock-cushioned packaging with verified online payments and live order status tracking.' },
            ].map((item, idx) => (
              <div key={item.title} className={idx === 0 ? 'pt-0 sm:pr-6' : 'pt-6 sm:pt-0 sm:pl-6'}>
                <h3 className="font-display text-base font-bold text-[#111318]">{item.title}</h3>
                <p className="mt-2 text-sm text-[#525866] leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Instagram Gallery */}
      {banners.instagramGallery.length > 0 && (
        <section className="border-t border-[#e4e7ec] bg-[#f6f7f9]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111318]">
                  From Our Print Bed
                </h2>
                <p className="mt-1 text-sm text-[#525866]">Follow @_3d_farm_ on Instagram for new releases and behind-the-scenes prints.</p>
              </div>
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111318] hover:text-[#4f46e5] transition-colors shrink-0"
              >
                <Instagram className="w-4 h-4" />
                <span>@_3d_farm_</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {banners.instagramGallery.map((post, idx) => (
                <a
                  key={idx}
                  href={post.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative aspect-square overflow-hidden rounded-xl bg-white"
                >
                  <SafeImage
                    src={post.image}
                    alt={post.caption}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. Genuine Customer Reviews (zero fabricated reviews) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111318]">
            Customer Reviews
          </h2>
          <Link to="/shop" className="text-sm font-semibold text-[#4f46e5] hover:underline">
            Review a product you ordered
          </Link>
        </div>

        {reviews.length === 0 ? (
          <div className="py-10 px-6 bg-[#f6f7f9] rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="font-display text-lg font-semibold text-[#111318]">Genuine buyer reviews appear here</p>
              <p className="mt-1 text-sm text-[#525866]">
                We never fabricate ratings or testimonials. Signed-in customers can post verified reviews directly on any product page.
              </p>
            </div>
            <Link
              to="/custom-product"
              className="px-5 py-2.5 bg-[#111318] hover:bg-[#4f46e5] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Order Custom Print
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.map((rev) => (
              <div key={rev.id} className="p-6 rounded-xl border border-[#e4e7ec] bg-white">
                <div className="flex items-center gap-1 text-[#111318] mb-3">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-current" />
                  ))}
                </div>
                <p className="text-sm text-[#111318] leading-relaxed">{rev.comment}</p>
                <p className="mt-4 text-xs text-[#525866]">
                  {rev.customerName}
                  {rev.verifiedPurchase && ' · Verified Buyer'}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
