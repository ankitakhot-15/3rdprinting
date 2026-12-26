import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  DatabaseSchema,
  OfferRecord,
  OrderItem,
  PublicUser,
  UserRecord,
} from './types.ts';
import { hashPassword } from './security.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, '3dfarm-db.json');

const IMG_HERO = '/src/assets/images/hero_3dfarm_studio_1798280938341.jpg';
const IMG_LAMP = '/src/assets/images/product_fluted_lamp_1798280940639.jpg';
const IMG_PLANTER = '/src/assets/images/product_geometric_planter_1798280940969.jpg';
const IMG_ORGANIZER = '/src/assets/images/product_desk_organizer_1798280941360.jpg';
const IMG_PROTOTYPE = '/src/assets/images/product_custom_prototype_1798280941960.jpg';
const IMG_SCULPTURE = '/src/assets/images/product_abstract_sculpture_1798280942118.jpg';

function createInitialDatabase(): DatabaseSchema {
  const now = new Date().toISOString();
  const nextMonth = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString().slice(0, 10);

  return {
    adminClaimed: false,
    users: [],
    categories: [
      {
        id: 'cat-lighting',
        name: 'Architectural Lighting',
        slug: 'lighting',
        description: 'Fluted sculptural table lamps and diffused ambient shades.',
        image: IMG_LAMP,
        active: true,
        createdAt: now,
      },
      {
        id: 'cat-planters',
        name: 'Planters & Decor',
        slug: 'planters',
        description: 'Geometric Voronoi pots and modern indoor vessels.',
        image: IMG_PLANTER,
        active: true,
        createdAt: now,
      },
      {
        id: 'cat-desk',
        name: 'Desk Organization',
        slug: 'desk-organization',
        description: 'Modular honeycomb caddies, trays, and studio holders.',
        image: IMG_ORGANIZER,
        active: true,
        createdAt: now,
      },
      {
        id: 'cat-prototypes',
        name: 'Custom Prototypes',
        slug: 'prototypes',
        description: 'Functional mechanical gears, enclosures, and scale models.',
        image: IMG_PROTOTYPE,
        active: true,
        createdAt: now,
      },
      {
        id: 'cat-sculptures',
        name: 'Sculptures & Gifts',
        slug: 'sculptures',
        description: 'Abstract desk pieces, articulated art, and personalized charms.',
        image: IMG_SCULPTURE,
        active: true,
        createdAt: now,
      },
    ],
    products: [
      {
        id: 'prod-fluted-lamp',
        name: 'Twisted Fluted Table Lamp (Sample)',
        slug: 'twisted-fluted-table-lamp',
        sku: '3DF-LMP-001',
        categoryId: 'cat-lighting',
        description:
          'Sample catalog entry — replace pricing and photos in the Admin Panel with your Instagram listing. Diffused spiral-fluted lamp shade printed in translucent pearl-white PLA+ on a weighted brushed base.',
        regularPrice: 2499,
        sellingPrice: 1899,
        stock: 14,
        material: 'Translucent Pearl PLA+',
        dimensions: '16 cm × 16 cm × 28 cm',
        weight: '480 g',
        productionTime: '2–3 business days',
        colors: ['Pearl White', 'Warm Ivory', 'Graphite Grey'],
        sizes: ['Standard (28 cm)', 'Tall (36 cm)'],
        images: [IMG_LAMP, IMG_HERO],
        featured: true,
        bestSeller: true,
        newArrival: false,
        active: true,
        isSample: true,
        createdAt: now,
      },
      {
        id: 'prod-voronoi-planter',
        name: 'Voronoi Geometric Planter (Sample)',
        slug: 'voronoi-geometric-planter',
        sku: '3DF-PLT-002',
        categoryId: 'cat-planters',
        description:
          'Sample catalog entry — edit in Admin Panel. Faceted geometric succulent planter featuring integrated drainage channels and a crisp matte charcoal finish.',
        regularPrice: 899,
        sellingPrice: 649,
        stock: 25,
        material: 'Matte PETG (Water-Resistant)',
        dimensions: '12 cm × 12 cm × 10 cm',
        weight: '190 g',
        productionTime: '1–2 business days',
        colors: ['Matte Charcoal', 'Stone White', 'Electric Indigo'],
        sizes: ['Small (10 cm)', 'Medium (14 cm)', 'Large (18 cm)'],
        images: [IMG_PLANTER, IMG_HERO],
        featured: true,
        bestSeller: true,
        newArrival: true,
        active: true,
        isSample: true,
        createdAt: now,
      },
      {
        id: 'prod-desk-caddy',
        name: 'Modular Honeycomb Desk System (Sample)',
        slug: 'modular-honeycomb-desk-system',
        sku: '3DF-DSK-003',
        categoryId: 'cat-desk',
        description:
          'Sample catalog entry — edit in Admin Panel. Interlocking desktop organizer set built for pens, notebooks, phone stand, and small hardware with a contrast accent tray.',
        regularPrice: 1599,
        sellingPrice: 1199,
        stock: 18,
        material: 'Matte PLA+ Composite',
        dimensions: '26 cm × 14 cm × 11 cm',
        weight: '360 g',
        productionTime: '2–3 business days',
        colors: ['Graphite / Indigo', 'All Charcoal', 'Alabaster / Violet'],
        sizes: ['4-Piece Set', '6-Piece Studio Set'],
        images: [IMG_ORGANIZER, IMG_HERO],
        featured: true,
        bestSeller: false,
        newArrival: true,
        active: true,
        isSample: true,
        createdAt: now,
      },
      {
        id: 'prod-helical-gear',
        name: 'Precision Gear & Model Prototype (Sample)',
        slug: 'precision-gear-model-prototype',
        sku: '3DF-PRO-004',
        categoryId: 'cat-prototypes',
        description:
          'Sample catalog entry — edit in Admin Panel. High-tolerance mechanical gear set and architectural pavilion scale model printed in rigid resin and carbon-fiber reinforced polymer.',
        regularPrice: 2999,
        sellingPrice: 2499,
        stock: 8,
        material: 'Carbon-Fiber PETG / Tough Resin',
        dimensions: 'Custom per CAD file',
        weight: '310 g',
        productionTime: '3–5 business days',
        colors: ['Resin White / Carbon', 'Matte Black', 'Technical Grey'],
        sizes: ['Standard Prototype', 'Display Scale'],
        images: [IMG_PROTOTYPE],
        featured: false,
        bestSeller: true,
        newArrival: false,
        active: true,
        isSample: true,
        createdAt: now,
      },
      {
        id: 'prod-ribbon-sculpture',
        name: 'Twisted Ribbon Sculpture & Charm Set (Sample)',
        slug: 'twisted-ribbon-sculpture-set',
        sku: '3DF-ART-005',
        categoryId: 'cat-sculptures',
        description:
          'Sample catalog entry — edit in Admin Panel. Contemporary dual-tone abstract desk sculpture paired with matching faceted geometric keychain charms.',
        regularPrice: 1299,
        sellingPrice: 949,
        stock: 20,
        material: 'Dual-Tone Silk & Matte PLA',
        dimensions: '11 cm × 11 cm × 21 cm',
        weight: '220 g',
        productionTime: '1–2 business days',
        colors: ['Electric Violet / White', 'Cobalt / Graphite', 'Monochrome Pearl'],
        sizes: ['Sculpture + Pair', 'Sculpture Only'],
        images: [IMG_SCULPTURE],
        featured: true,
        bestSeller: false,
        newArrival: true,
        active: true,
        isSample: true,
        createdAt: now,
      },
      {
        id: 'prod-studio-trio',
        name: 'Studio Essentials Curated Set (Sample)',
        slug: 'studio-essentials-curated-set',
        sku: '3DF-SET-006',
        categoryId: 'cat-desk',
        description:
          'Sample catalog entry — edit in Admin Panel. Complete architectural desk trio pairing the fluted table lamp, Voronoi planter, and modular cobalt organizer tray.',
        regularPrice: 4499,
        sellingPrice: 3499,
        stock: 6,
        material: 'PLA+ & Matte PETG Bundle',
        dimensions: '3-Piece Curated Collection',
        weight: '1.05 kg',
        productionTime: '3–4 business days',
        colors: ['White / Charcoal / Cobalt', 'All Neutral Studio'],
        sizes: ['Complete Trio'],
        images: [IMG_HERO, IMG_LAMP, IMG_ORGANIZER],
        featured: false,
        bestSeller: true,
        newArrival: true,
        active: true,
        isSample: true,
        createdAt: now,
      },
    ],
    orders: [],
    payments: [],
    inquiries: [],
    offers: [
      {
        id: 'offer-welcome',
        title: 'First Order Welcome Discount',
        description: 'Save 10% on ready-to-ship studio pieces when your cart crosses ₹999.',
        discountType: 'percentage',
        discountValue: 10,
        couponCode: 'FARM10',
        minPurchase: 999,
        maxDiscount: 500,
        startDate: now.slice(0, 10),
        expiryDate: nextMonth,
        active: true,
        createdAt: now,
      },
    ],
    reviews: [],
    wishlists: {},
    newsletter: [],
    banners: {
      announcementText: 'Free shipping across India on orders above ₹1,499 · Use code FARM10 for 10% off your first order',
      announcementActive: true,
      heroHeading: 'Your Ideas. Our 3D Creations.',
      heroSubtitle:
        'Precision 3D-printed lighting, desk systems, geometric decor, and bespoke custom parts crafted layer by layer for homes, studios, and engineers.',
      heroImage: IMG_HERO,
      heroCtaPrimary: 'Shop Now',
      heroCtaSecondary: 'Customize Your Product',
      customSectionTitle: 'Create Your Own 3D Product',
      customSectionSubtitle:
        'Have a sketch, STL idea, gift concept, or replacement part? Upload your reference, pick material and dimensions, and receive a direct WhatsApp quotation from our studio.',
      customSectionImage: IMG_PROTOTYPE,
      aboutHeading: 'Built Layer by Layer with Precision',
      aboutBody:
        '3D FARM combines industrial-grade additive manufacturing with clean contemporary form. Every piece is sliced, calibrated, printed, and hand-finished in small batches so your objects arrive crisp, durable, and ready to use.',
      instagramGallery: [
        { image: IMG_HERO, caption: 'Studio essentials bundle on travertine', link: 'https://www.instagram.com/_3d_farm_/' },
        { image: IMG_LAMP, caption: 'Spiral-fluted diffused desk lamp', link: 'https://www.instagram.com/_3d_farm_/' },
        { image: IMG_PLANTER, caption: 'Faceted Voronoi succulent vessel', link: 'https://www.instagram.com/_3d_farm_/' },
        { image: IMG_ORGANIZER, caption: 'Modular honeycomb desk caddy', link: 'https://www.instagram.com/_3d_farm_/' },
        { image: IMG_PROTOTYPE, caption: 'Precision gears & scale pavilion', link: 'https://www.instagram.com/_3d_farm_/' },
        { image: IMG_SCULPTURE, caption: 'Dual-tone ribbon sculpture & charms', link: 'https://www.instagram.com/_3d_farm_/' },
      ],
    },
    settings: {
      storeName: '3D FARM',
      whatsappNumber: '917219842734',
      email: 'hello@3dfarm.store',
      address: 'India · Pan-India Dispatch',
      instagramUrl: 'https://www.instagram.com/_3d_farm_/',
      shippingCharge: 99,
      freeShippingThreshold: 1499,
      codEnabled: true,
      shippingPolicy: 'Ready-to-ship items dispatch within 2–3 business days. Custom prints ship after quotation approval and quality inspection.',
      refundPolicy: 'Damaged-in-transit items are replaced free of charge when reported within 48 hours with unboxing photos.',
      privacyPolicy: 'Customer contact and delivery data are used strictly to fulfill orders and custom print quotations. Card details are never stored.',
    },
  };
}

let cachedDb: DatabaseSchema | null = null;

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  ensureDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      cachedDb = { ...createInitialDatabase(), ...parsed };
      applyEnvAdminOverride(cachedDb);
      return cachedDb;
    } catch {
      // Fall back to fresh DB if file was corrupted
    }
  }
  const initial = createInitialDatabase();
  applyEnvAdminOverride(initial);
  cachedDb = initial;
  saveDb(cachedDb);
  return cachedDb;
}

function applyEnvAdminOverride(db: DatabaseSchema): void {
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envPass = process.env.ADMIN_PASSWORD;
  if (!envEmail || !envPass || envPass.length < 6) return;
  const existing = db.users.find((u) => u.email.toLowerCase() === envEmail);
  if (!existing) {
    db.users.push({
      id: `adm-${crypto.randomUUID().slice(0, 8)}`,
      name: '3D FARM Admin',
      email: envEmail,
      phone: db.settings.whatsappNumber,
      role: 'super_admin',
      passwordHash: hashPassword(envPass),
      mustChangePassword: true,
      addresses: [],
      createdAt: new Date().toISOString(),
    });
    db.adminClaimed = true;
    saveDb(db);
  }
}

export function saveDb(db: DatabaseSchema): void {
  ensureDir();
  cachedDb = db;
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function toPublicUser(user: UserRecord): PublicUser {
  const { passwordHash: _omit, ...rest } = user;
  return rest;
}

export function hasAdminAccount(db: DatabaseSchema): boolean {
  return db.adminClaimed || db.users.some((u) => u.role === 'admin' || u.role === 'super_admin');
}

export function getActiveOffers(db: DatabaseSchema): OfferRecord[] {
  const today = new Date().toISOString().slice(0, 10);
  let changed = false;
  for (const offer of db.offers) {
    if (offer.active && offer.expiryDate && offer.expiryDate < today) {
      offer.active = false;
      changed = true;
    }
  }
  if (changed) saveDb(db);
  return db.offers.filter((o) => o.active && (!o.startDate || o.startDate <= today));
}

export function calculateOrderPricing(
  db: DatabaseSchema,
  requestedItems: { productId: string; quantity: number; selectedColor?: string; selectedSize?: string }[],
  couponCode?: string
): { items: OrderItem[]; subtotal: number; discount: number; appliedCoupon?: string; shipping: number; total: number; error?: string } {
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    return { items: [], subtotal: 0, discount: 0, shipping: 0, total: 0, error: 'Cart is empty.' };
  }

  const items: OrderItem[] = [];
  let subtotal = 0;

  for (const reqItem of requestedItems) {
    const qty = Math.floor(Number(reqItem.quantity));
    if (!reqItem.productId || !Number.isFinite(qty) || qty < 1 || qty > 100) {
      return { items: [], subtotal: 0, discount: 0, shipping: 0, total: 0, error: 'Invalid item quantity.' };
    }
    const product = db.products.find((p) => p.id === reqItem.productId && p.active);
    if (!product) {
      return { items: [], subtotal: 0, discount: 0, shipping: 0, total: 0, error: 'One or more products are unavailable.' };
    }
    if (product.stock < qty) {
      return {
        items: [],
        subtotal: 0,
        discount: 0,
        shipping: 0,
        total: 0,
        error: `Only ${product.stock} left in stock for ${product.name}.`,
      };
    }
    const lineTotal = product.sellingPrice * qty;
    subtotal += lineTotal;
    items.push({
      productId: product.id,
      name: product.name,
      image: product.images[0] || '',
      sku: product.sku,
      unitPrice: product.sellingPrice,
      quantity: qty,
      selectedColor: typeof reqItem.selectedColor === 'string' ? reqItem.selectedColor.slice(0, 60) : undefined,
      selectedSize: typeof reqItem.selectedSize === 'string' ? reqItem.selectedSize.slice(0, 60) : undefined,
    });
  }

  let discount = 0;
  let appliedCoupon: string | undefined;

  if (couponCode && couponCode.trim()) {
    const normalized = couponCode.trim().toUpperCase();
    const activeOffers = getActiveOffers(db);
    const offer = activeOffers.find((o) => o.couponCode.toUpperCase() === normalized);
    if (!offer) {
      return { items: [], subtotal, discount: 0, shipping: 0, total: 0, error: 'Invalid or expired coupon code.' };
    }
    if (subtotal < offer.minPurchase) {
      return {
        items: [],
        subtotal,
        discount: 0,
        shipping: 0,
        total: 0,
        error: `Minimum order of ₹${offer.minPurchase} required for ${normalized}.`,
      };
    }
    const eligibleSubtotal = offer.productId
      ? items.filter((i) => i.productId === offer.productId).reduce((sum, i) => sum + i.unitPrice * i.quantity, 0)
      : subtotal;
    if (offer.discountType === 'percentage') {
      discount = Math.round((eligibleSubtotal * offer.discountValue) / 100);
    } else {
      discount = Math.round(offer.discountValue);
    }
    if (offer.maxDiscount > 0) discount = Math.min(discount, offer.maxDiscount);
    discount = Math.min(discount, subtotal);
    appliedCoupon = offer.couponCode;
  }

  const afterDiscount = Math.max(0, subtotal - discount);
  const shipping = afterDiscount >= db.settings.freeShippingThreshold ? 0 : db.settings.shippingCharge;
  const total = afterDiscount + shipping;

  return { items, subtotal, discount, appliedCoupon, shipping, total };
}

export function buildWhatsappUrl(phone: string, message: string): string {
  let digits = (phone || '917219842734').replace(/\D/g, '');
  if (!digits) digits = '917219842734';
  if (digits.length === 10) digits = `91${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
