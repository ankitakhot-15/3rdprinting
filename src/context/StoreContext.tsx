import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { adminApi, api, extractErrorMessage, setAdminAuthToken, setAuthToken } from '../services/api';
import type { BannerContent, CartItem, Category, Offer, Product, StoreSettings, User } from '../types';

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface AppliedCoupon {
  code: string;
  title?: string;
  discount: number;
  shipping: number;
  total: number;
}

interface StoreContextValue {
  loading: boolean;
  products: Product[];
  categories: Category[];
  offers: Offer[];
  settings: StoreSettings;
  banners: BannerContent;
  paymentMode: 'live' | 'sandbox';
  razorpayKeyId: string;
  user: User | null;
  authChecked: boolean;
  adminUser: User | null;
  adminAuthChecked: boolean;
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  cartCount: number;
  cartSubtotal: number;
  appliedCoupon: AppliedCoupon | null;
  applyCoupon: (code: string) => Promise<boolean>;
  clearCoupon: () => void;
  wishlist: string[];
  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;
  refreshCatalog: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshAdmin: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (data: { name: string; email: string; phone: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
  adminLogin: (email: string, password: string) => Promise<User>;
  adminLogout: () => Promise<void>;
  setAuthenticatedAdmin: (user: User, token?: string | null) => void;
  addToCart: (product: Product, opts?: { color?: string; size?: string; quantity?: number; openDrawer?: boolean }) => void;
  updateCartQty: (key: string, quantity: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => Promise<void>;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  toasts: Toast[];
  dismissToast: (id: string) => void;
}

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: '3D FARM',
  whatsappNumber: '917219842734',
  email: 'hello@3dfarm.store',
  address: 'India · Pan-India Dispatch',
  instagramUrl: 'https://www.instagram.com/_3d_farm_/',
  shippingCharge: 99,
  freeShippingThreshold: 1499,
  codEnabled: true,
  shippingPolicy: '',
  refundPolicy: '',
  privacyPolicy: '',
};

const DEFAULT_BANNERS: BannerContent = {
  announcementText: '',
  announcementActive: false,
  heroHeading: 'Your Ideas. Our 3D Creations.',
  heroSubtitle: 'Precision 3D-printed lighting, desk systems, geometric decor, and bespoke custom parts.',
  heroImage: '/src/assets/images/hero_3dfarm_studio_1798280938341.jpg',
  heroCtaPrimary: 'Shop Now',
  heroCtaSecondary: 'Customize Your Product',
  customSectionTitle: 'Create Your Own 3D Product',
  customSectionSubtitle: 'Upload your reference, pick material and dimensions, and receive a direct WhatsApp quotation.',
  customSectionImage: '/src/assets/images/product_custom_prototype_1798280941960.jpg',
  aboutHeading: 'Built Layer by Layer with Precision',
  aboutBody: '',
  instagramGallery: [],
};

const CART_STORAGE_KEY = '3dfarm_cart_v1';
const WISHLIST_STORAGE_KEY = '3dfarm_wishlist_v1';
const COUPON_STORAGE_KEY = '3dfarm_coupon_v1';

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [banners, setBanners] = useState<BannerContent>(DEFAULT_BANNERS);
  const [paymentMode, setPaymentMode] = useState<'live' | 'sandbox'>('sandbox');
  const [razorpayKeyId, setRazorpayKeyId] = useState('');

  // Strictly isolated customer vs admin sessions
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [adminUser, setAdminUser] = useState<User | null>(null);
  const [adminAuthChecked, setAdminAuthChecked] = useState(false);

  const [cartOpen, setCartOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [savedCouponCode, setSavedCouponCode] = useState<string>(() => {
    try {
      return localStorage.getItem(COUPON_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore storage errors
    }
  }, [wishlist]);

  useEffect(() => {
    try {
      if (savedCouponCode) localStorage.setItem(COUPON_STORAGE_KEY, savedCouponCode);
      else localStorage.removeItem(COUPON_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, [savedCouponCode]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      window.setTimeout(() => dismissToast(id), 3400);
    },
    [dismissToast]
  );

  // Auto-recompute coupon discount whenever cart changes
  useEffect(() => {
    if (!savedCouponCode || cart.length === 0) {
      setAppliedCoupon(null);
      return;
    }
    let cancelled = false;
    api
      .post('/coupons/validate', {
        code: savedCouponCode,
        items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      })
      .then((res) => {
        if (cancelled) return;
        setAppliedCoupon({
          code: res.data.couponCode,
          title: res.data.title,
          discount: res.data.discount,
          shipping: res.data.shipping,
          total: res.data.total,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setAppliedCoupon(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [savedCouponCode, cart]);

  const applyCoupon = useCallback(
    async (code: string): Promise<boolean> => {
      const normalized = code.trim().toUpperCase();
      if (!normalized) return false;
      if (cart.length === 0) {
        showToast('Add products to your bag before applying a coupon.', 'error');
        return false;
      }
      try {
        const res = await api.post('/coupons/validate', {
          code: normalized,
          items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        });
        setSavedCouponCode(res.data.couponCode);
        setAppliedCoupon({
          code: res.data.couponCode,
          title: res.data.title,
          discount: res.data.discount,
          shipping: res.data.shipping,
          total: res.data.total,
        });
        showToast(`Coupon ${res.data.couponCode} applied — saved ₹${res.data.discount}.`);
        return true;
      } catch (err) {
        showToast(extractErrorMessage(err, 'Invalid or expired coupon code.'), 'error');
        return false;
      }
    },
    [cart, showToast]
  );

  const clearCoupon = useCallback(() => {
    setSavedCouponCode('');
    setAppliedCoupon(null);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const [settingsRes, catRes, prodRes, offerRes] = await Promise.all([
        api.get('/settings'),
        api.get('/categories'),
        api.get('/products'),
        api.get('/offers'),
      ]);
      if (settingsRes.data?.settings) setSettings(settingsRes.data.settings);
      if (settingsRes.data?.banners) setBanners(settingsRes.data.banners);
      if (settingsRes.data?.paymentMode) setPaymentMode(settingsRes.data.paymentMode);
      if (typeof settingsRes.data?.razorpayKeyId === 'string') setRazorpayKeyId(settingsRes.data.razorpayKeyId);
      setCategories(catRes.data?.categories || []);
      setProducts(prodRes.data?.products || []);
      setOffers(offerRes.data?.offers || []);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to load store catalog.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      const me = res.data?.user as User;
      if (me?.role === 'customer') {
        setUser(me);
        const wlRes = await api.get('/wishlist');
        if (Array.isArray(wlRes.data?.productIds)) {
          setWishlist(wlRes.data.productIds);
        }
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setAuthChecked(true);
    }
  }, []);

  const refreshAdmin = useCallback(async () => {
    try {
      const res = await adminApi.get('/auth/admin/me');
      setAdminUser(res.data?.user || null);
    } catch {
      setAdminUser(null);
    } finally {
      setAdminAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
    void refreshUser();
    void refreshAdmin();
  }, [refreshCatalog, refreshUser, refreshAdmin]);

  const setAuthenticatedAdmin = useCallback((nextAdmin: User, token?: string | null) => {
    if (token !== undefined) setAdminAuthToken(token);
    setAdminUser(nextAdmin);
    setAdminAuthChecked(true);
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const res = await api.post('/auth/login', { email, password });
    setAuthToken(res.data?.token || null);
    setUser(res.data.user);
    setAuthChecked(true);
    try {
      const wlRes = await api.get('/wishlist');
      if (Array.isArray(wlRes.data?.productIds)) setWishlist(wlRes.data.productIds);
    } catch {
      // ignore wishlist fetch error
    }
    return res.data.user as User;
  }, []);

  const register = useCallback(
    async (data: { name: string; email: string; phone: string; password: string }): Promise<User> => {
      const res = await api.post('/auth/register', data);
      setAuthToken(res.data?.token || null);
      setUser(res.data.user);
      setAuthChecked(true);
      return res.data.user as User;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // clear local state anyway
    }
    setAuthToken(null);
    setUser(null);
    showToast('Signed out.', 'info');
  }, [showToast]);

  const adminLogin = useCallback(async (email: string, password: string): Promise<User> => {
    const res = await adminApi.post('/auth/admin/login', { email, password });
    setAdminAuthToken(res.data?.token || null);
    setAdminUser(res.data.user);
    setAdminAuthChecked(true);
    return res.data.user as User;
  }, []);

  const adminLogout = useCallback(async () => {
    try {
      await adminApi.post('/auth/admin/logout');
    } catch {
      // clear local state anyway
    }
    setAdminAuthToken(null);
    setAdminUser(null);
    showToast('Signed out of Admin Panel.', 'info');
  }, [showToast]);

  const addToCart = useCallback(
    (product: Product, opts?: { color?: string; size?: string; quantity?: number; openDrawer?: boolean }) => {
      if (product.stock < 1) {
        showToast('This product is currently out of stock.', 'error');
        return;
      }
      const selectedColor = opts?.color || product.colors[0] || 'Standard';
      const selectedSize = opts?.size || product.sizes[0] || 'Standard';
      const quantity = Math.max(1, opts?.quantity || 1);
      const key = `${product.id}__${selectedColor}__${selectedSize}`;

      setCart((prev) => {
        const existing = prev.find((item) => item.key === key);
        if (existing) {
          const nextQty = Math.min(product.stock, existing.quantity + quantity);
          return prev.map((item) => (item.key === key ? { ...item, quantity: nextQty, stock: product.stock } : item));
        }
        return [
          ...prev,
          {
            key,
            productId: product.id,
            name: product.name,
            slug: product.slug,
            image: product.images[0] || '',
            unitPrice: product.sellingPrice,
            regularPrice: product.regularPrice,
            quantity: Math.min(product.stock, quantity),
            stock: product.stock,
            selectedColor,
            selectedSize,
          },
        ];
      });
      showToast(`Added ${product.name} to your bag.`);
      if (opts?.openDrawer !== false) setCartOpen(true);
    },
    [showToast]
  );

  const updateCartQty = useCallback((key: string, quantity: number) => {
    if (quantity < 1) {
      setCart((prev) => prev.filter((item) => item.key !== key));
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.key === key ? { ...item, quantity: Math.min(item.stock, quantity) } : item))
    );
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setSavedCouponCode('');
    setAppliedCoupon(null);
  }, []);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (user) {
        try {
          const res = await api.post('/wishlist/toggle', { productId });
          setWishlist(res.data.productIds || []);
          const added = (res.data.productIds as string[]).includes(productId);
          showToast(added ? 'Saved to wishlist.' : 'Removed from wishlist.', 'info');
          return;
        } catch (err) {
          showToast(extractErrorMessage(err), 'error');
          return;
        }
      }
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
        showToast(exists ? 'Removed from wishlist.' : 'Saved to wishlist.', 'info');
        return next;
      });
    },
    [user, showToast]
  );

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const cartSubtotal = useMemo(() => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0), [cart]);

  const value = useMemo<StoreContextValue>(
    () => ({
      loading,
      products,
      categories,
      offers,
      settings,
      banners,
      paymentMode,
      razorpayKeyId,
      user,
      authChecked,
      adminUser,
      adminAuthChecked,
      cart,
      cartOpen,
      setCartOpen,
      cartCount,
      cartSubtotal,
      appliedCoupon,
      applyCoupon,
      clearCoupon,
      wishlist,
      quickViewProduct,
      setQuickViewProduct,
      refreshCatalog,
      refreshUser,
      refreshAdmin,
      login,
      register,
      logout,
      adminLogin,
      adminLogout,
      setAuthenticatedAdmin,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      toggleWishlist,
      showToast,
      toasts,
      dismissToast,
    }),
    [
      loading,
      products,
      categories,
      offers,
      settings,
      banners,
      paymentMode,
      razorpayKeyId,
      user,
      authChecked,
      adminUser,
      adminAuthChecked,
      cart,
      cartOpen,
      cartCount,
      cartSubtotal,
      appliedCoupon,
      applyCoupon,
      clearCoupon,
      wishlist,
      quickViewProduct,
      refreshCatalog,
      refreshUser,
      refreshAdmin,
      login,
      register,
      logout,
      adminLogin,
      adminLogout,
      setAuthenticatedAdmin,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      toggleWishlist,
      showToast,
      toasts,
      dismissToast,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
