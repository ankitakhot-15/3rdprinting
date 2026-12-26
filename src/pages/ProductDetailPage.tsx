import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Heart, Minus, Plus, Star, ArrowLeft } from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import { useStore } from '../context/StoreContext';
import type { Product, Review } from '../types';
import { formatDate, formatINR, getDiscountPercent } from '../utils/format';
import { SafeImage } from '../components/SafeImage';
import { ProductCard } from '../components/ProductCard';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, wishlist, user, showToast } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [qty, setQty] = useState(1);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .get(`/products/${encodeURIComponent(id)}`)
      .then((res) => {
        const prod = res.data.product as Product;
        setProduct(prod);
        setRelated(res.data.related || []);
        setReviews(res.data.reviews || []);
        setActiveImage(0);
        setColor(prod.colors[0] || 'Standard');
        setSize(prod.sizes[0] || 'Standard');
        setQty(1);
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [id]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setSubmittingReview(true);
    try {
      const res = await api.post('/reviews', { productId: product.id, rating, comment });
      setReviews((prev) => [res.data.review, ...prev]);
      setComment('');
      showToast('Thank you for sharing your review.');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 aspect-[4/3] bg-[#f1f3f6] rounded-2xl" />
          <div className="lg:col-span-5 space-y-4">
            <div className="h-4 w-32 bg-[#f1f3f6] rounded" />
            <div className="h-9 w-3/4 bg-[#f1f3f6] rounded" />
            <div className="h-6 w-40 bg-[#f1f3f6] rounded" />
            <div className="h-24 w-full bg-[#f1f3f6] rounded" />
          </div>
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-24 text-center">
        <h1 className="font-display text-2xl font-bold text-[#111318]">Product not found</h1>
        <Link to="/shop" className="mt-4 inline-block text-sm font-semibold text-[#4f46e5] hover:underline">
          Return to shop
        </Link>
      </main>
    );
  }

  const saved = wishlist.includes(product.id);
  const discount = getDiscountPercent(product.regularPrice, product.sellingPrice);
  const avgRating =
    reviews.length > 0 ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : null;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <Link
        to="/shop"
        className="inline-flex items-center gap-1.5 text-sm text-[#525866] hover:text-[#111318] mb-8 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Shop
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Sticky Image Gallery */}
        <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-4">
          <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#f6f7f9]">
            <SafeImage
              src={product.images[activeImage] || product.images[0]}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto no-scrollbar">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  className={`w-20 h-20 rounded-xl overflow-hidden shrink-0 border-2 transition-colors ${
                    activeImage === i ? 'border-[#4f46e5]' : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <SafeImage src={img} alt={`${product.name} view ${i + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs text-[#525866]">
              {product.categoryName} · SKU {product.sku}
            </p>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111318]">
              {product.name}
            </h1>

            <div className="mt-4 flex flex-wrap items-baseline gap-3 font-mono tabular-nums">
              <span className="text-2xl font-bold text-[#111318]">{formatINR(product.sellingPrice)}</span>
              {product.regularPrice > product.sellingPrice && (
                <>
                  <span className="text-base text-[#6b7280] line-through">{formatINR(product.regularPrice)}</span>
                  <span className="text-xs font-semibold text-[#4f46e5]">Save {discount}%</span>
                </>
              )}
            </div>

            {avgRating && (
              <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-[#111318] font-mono tabular-nums">
                <Star className="w-4 h-4 fill-[#111318]" />
                {avgRating} · {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
              </p>
            )}
          </div>

          <p className="text-sm sm:text-base text-[#525866] leading-relaxed">{product.description}</p>

          {/* Variants */}
          {product.colors.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-[#111318] mb-2">Colour: {color}</p>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                      color === c
                        ? 'bg-[#111318] text-white border-[#111318]'
                        : 'bg-white text-[#111318] border-[#e4e7ec] hover:border-[#111318]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {product.sizes.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-[#111318] mb-2">Size: {size}</p>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSize(s)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                      size === s
                        ? 'bg-[#111318] text-white border-[#111318]'
                        : 'bg-white text-[#111318] border-[#e4e7ec] hover:border-[#111318]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity & Availability */}
          <div className="flex items-center justify-between pt-2">
            <div className="inline-flex items-center border border-[#e4e7ec] rounded-lg">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="p-2.5 text-[#111318] hover:bg-[#f6f7f9]"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 font-mono text-sm tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                aria-label="Increase quantity"
                className="p-2.5 text-[#111318] hover:bg-[#f6f7f9]"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <span className="text-xs font-medium text-[#525866]">
              {product.stock > 0 ? `${product.stock} in stock · Ready to print` : 'Currently out of stock'}
            </span>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              disabled={product.stock < 1}
              onClick={() => addToCart(product, { color, size, quantity: qty })}
              className="flex-1 py-3.5 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-40"
            >
              Add to Bag
            </button>
            <button
              type="button"
              disabled={product.stock < 1}
              onClick={() => {
                addToCart(product, { color, size, quantity: qty, openDrawer: false });
                navigate('/checkout');
              }}
              className="flex-1 py-3.5 bg-[#111318] hover:bg-[#2a2f3a] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-40"
            >
              Buy Now
            </button>
            <button
              type="button"
              onClick={() => void toggleWishlist(product.id)}
              aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
              className={`p-3.5 border rounded-lg transition-colors ${
                saved ? 'border-[#4f46e5] text-[#4f46e5]' : 'border-[#e4e7ec] text-[#111318] hover:border-[#111318]'
              }`}
            >
              <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
            </button>
          </div>

          <Link
            to={`/custom-product?product=${encodeURIComponent(product.name)}&color=${encodeURIComponent(color)}&size=${encodeURIComponent(size)}&image=${encodeURIComponent(product.images[0] || '')}`}
            className="w-full py-3 px-4 border border-[#e4e7ec] hover:border-emerald-600 hover:text-emerald-700 rounded-lg text-xs font-semibold text-[#111318] flex items-center justify-center gap-2 transition-colors"
          >
            Customize This Product · WhatsApp (+91 7219842734)
          </Link>

          {/* Specifications */}
          <dl className="pt-6 border-t border-[#e4e7ec] divide-y divide-[#eef0f4] text-sm">
            {[
              { label: 'Material', value: product.material },
              { label: 'Dimensions', value: product.dimensions },
              { label: 'Weight', value: product.weight },
              { label: 'Estimated Production', value: product.productionTime },
            ].map((spec) => (
              <div key={spec.label} className="py-3 flex justify-between gap-4">
                <dt className="text-[#525866]">{spec.label}</dt>
                <dd className="text-[#111318] font-medium text-right">{spec.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-20 pt-12 border-t border-[#e4e7ec] grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5">
          <h2 className="font-display text-2xl font-bold text-[#111318]">Customer Reviews</h2>
          <p className="mt-1 text-sm text-[#525866]">
            {reviews.length === 0
              ? 'No reviews yet. Be the first buyer to share feedback.'
              : `${reviews.length} genuine ${reviews.length === 1 ? 'review' : 'reviews'} submitted.`}
          </p>

          {user ? (
            <form onSubmit={handleReviewSubmit} className="mt-6 space-y-4">
              <div>
                <label className="text-xs font-semibold text-[#111318] block mb-1.5">Your Rating</label>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-1"
                    >
                      <Star className={`w-5 h-5 ${star <= rating ? 'fill-[#111318] text-[#111318]' : 'text-[#d1d5db]'}`} />
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                required
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share your experience with print finish, dimensions, and packaging..."
                className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="px-5 py-2.5 bg-[#111318] text-white text-sm font-semibold rounded-lg hover:bg-[#4f46e5] transition-colors disabled:opacity-50"
              >
                {submittingReview ? 'Submitting...' : 'Post Review'}
              </button>
            </form>
          ) : (
            <Link
              to="/account"
              className="mt-5 inline-block px-4 py-2 border border-[#e4e7ec] rounded-lg text-sm font-semibold text-[#111318] hover:border-[#111318]"
            >
              Sign in to leave a review
            </Link>
          )}
        </div>

        <div className="lg:col-span-7 space-y-4">
          {reviews.map((rev) => (
            <div key={rev.id} className="p-5 rounded-xl border border-[#e4e7ec] bg-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-[#111318]">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-current" />
                  ))}
                </div>
                <span className="text-xs text-[#525866]">{formatDate(rev.createdAt)}</span>
              </div>
              <p className="mt-3 text-sm text-[#111318] leading-relaxed">{rev.comment}</p>
              <p className="mt-3 text-xs text-[#525866]">
                {rev.customerName}
                {rev.verifiedPurchase && ' · Verified Buyer'}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-20 pt-12 border-t border-[#e4e7ec]">
          <h2 className="font-display text-2xl font-bold text-[#111318] mb-8">Related Creations</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
