import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import {
  buildWhatsappUrl,
  calculateOrderPricing,
  getActiveOffers,
  hasAdminAccount,
  loadDb,
  saveDb,
  toPublicUser,
} from './server/store.ts';
import {
  clearAdminSessionCookie,
  clearCustomerSessionCookie,
  createRateLimiter,
  extractAdminSessionFromReq,
  extractCustomerSessionFromReq,
  extractSessionFromReq,
  hashPassword,
  isValidEmail,
  isValidPhone,
  isValidPincode,
  sanitizeSafeUrl,
  sanitizeString,
  setAdminSessionCookie,
  setCustomerSessionCookie,
  signSessionToken,
  slugify,
  verifyCsrfForCookieMutations,
  verifyHmacSignature,
  verifyPassword,
} from './server/security.ts';
import type {
  InquiryStatus,
  OrderRecord,
  OrderStatus,
  PaymentRecord,
  ProductRecord,
} from './server/types.ts';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const DIST_DIR = path.resolve(process.cwd(), 'dist');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.set('trust proxy', 1);

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// Scoped CORS for configured origins
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  const allowedOrigin = process.env.CORS_ORIGIN?.trim();
  const host = ((req.headers['x-forwarded-host'] as string | undefined) || req.headers.host || '').split(',')[0].trim();
  if (origin) {
    let isAllowed = false;
    if (allowedOrigin && origin === allowedOrigin) {
      isAllowed = true;
    } else if (host) {
      try {
        isAllowed = new URL(origin).host === host;
      } catch {
        isAllowed = false;
      }
    }
    if (isAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Requested-With,X-Portal');
    }
  }
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

// Preserve rawBody for Razorpay webhook signature check
app.use(
  express.json({
    limit: '2mb',
    verify: (req, _res, buf) => {
      (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(verifyCsrfForCookieMutations);

// Serve uploaded images & safe inquiry attachments with path confinement
app.get('/uploads/:filename', (req, res) => {
  const filename = path.basename(req.params.filename || '');
  if (!/^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|gif|bmp|pdf|stl|obj|3mf|step|stp|zip)$/i.test(filename)) {
    res.status(400).send('Invalid file name');
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).send('Not found');
    return;
  }
  const ext = path.extname(filename).toLowerCase();
  const inlineSafe = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.pdf'].includes(ext);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  if (!inlineSafe) {
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  }
  res.sendFile(resolved);
});

// Multer configuration for product & inquiry image uploads
const allowedMimes = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/jpg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = allowedMimes.get(file.mimetype) || '.jpg';
    cb(null, `3df-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!allowedMimes.has(file.mimetype)) {
      cb(new Error('Only JPG, PNG, and WebP images under 12 MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

const allowedInquiryExts = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.bmp',
  '.pdf',
  '.stl',
  '.obj',
  '.3mf',
  '.step',
  '.stp',
  '.zip',
]);
const imageExts = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp']);

const inquiryStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    const safeExt = allowedInquiryExts.has(rawExt)
      ? rawExt
      : allowedMimes.get(file.mimetype) || '.bin';
    cb(null, `3df-inq-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`);
  },
});

const inquiryUpload = multer({
  storage: inquiryStorage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!allowedInquiryExts.has(ext) && !allowedMimes.has(file.mimetype)) {
      cb(new Error('Allowed files: PNG, JPG, JPEG, WebP, GIF, BMP, PDF, STL, OBJ, 3MF, STEP, ZIP (max 20 MB).'));
      return;
    }
    cb(null, true);
  },
});

// Auth & RBAC middlewares (strictly separate customer vs admin sessions)
function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const session = extractSessionFromReq(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  (req as Request & { session?: typeof session }).session = session;
  next();
}

function requireCustomer(req: Request, res: Response, next: NextFunction): void {
  const session = extractCustomerSessionFromReq(req);
  if (!session) {
    res.status(401).json({ error: 'Customer sign-in required.' });
    return;
  }
  (req as Request & { session?: typeof session }).session = session;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const session = extractAdminSessionFromReq(req);
  if (!session) {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  (req as Request & { session?: typeof session }).session = session;
  next();
}

const getSession = (req: Request) =>
  (req as Request & { session?: ReturnType<typeof extractSessionFromReq> }).session || extractSessionFromReq(req);

const authLimiter = createRateLimiter(30, 15 * 60 * 1000);
const inquiryLimiter = createRateLimiter(20, 15 * 60 * 1000);
const apiLimiter = createRateLimiter(300, 60 * 1000);

app.use('/api', apiLimiter);

// ==================== AUTH ROUTES ====================

app.get('/api/auth/admin/status', (_req, res) => {
  const db = loadDb();
  res.json({ needsAdminSetup: !hasAdminAccount(db) });
});

app.post('/api/auth/admin/setup', authLimiter, (req, res) => {
  const db = loadDb();
  if (hasAdminAccount(db)) {
    res.status(409).json({ error: 'Admin account is already configured. Please sign in.' });
    return;
  }
  const name = sanitizeString(req.body?.name, 120) || '3D FARM Admin';
  const email = sanitizeString(req.body?.email, 180).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Enter a valid admin email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
    return;
  }
  const user = {
    id: `adm-${crypto.randomUUID().slice(0, 8)}`,
    name,
    email,
    phone: db.settings.whatsappNumber,
    role: 'super_admin' as const,
    passwordHash: hashPassword(password),
    mustChangePassword: false,
    addresses: [],
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  db.adminClaimed = true;
  saveDb(db);
  const token = signSessionToken({ uid: user.id, email: user.email, role: user.role });
  setAdminSessionCookie(res, token);
  res.status(201).json({ user: toPublicUser(user), token });
});

app.post('/api/auth/admin/login', authLimiter, (req, res) => {
  const db = loadDb();
  const email = sanitizeString(req.body?.email, 180).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid admin email or password.' });
    return;
  }
  if (user.role !== 'admin' && user.role !== 'super_admin') {
    res.status(403).json({ error: 'This account does not have administrator access.' });
    return;
  }
  const token = signSessionToken({ uid: user.id, email: user.email, role: user.role });
  setAdminSessionCookie(res, token);
  res.json({ user: toPublicUser(user), token });
});

app.get('/api/auth/admin/me', requireAdmin, (req, res) => {
  const db = loadDb();
  const session = extractAdminSessionFromReq(req);
  const user = db.users.find((u) => u.id === session?.uid);
  if (!user) {
    res.status(401).json({ error: 'Admin session not found.' });
    return;
  }
  res.json({ user: toPublicUser(user) });
});

app.post('/api/auth/admin/logout', (_req, res) => {
  clearAdminSessionCookie(res);
  res.json({ ok: true });
});

app.post('/api/auth/register', authLimiter, (req, res) => {
  const db = loadDb();
  const name = sanitizeString(req.body?.name, 120);
  const email = sanitizeString(req.body?.email, 180).toLowerCase();
  const phone = sanitizeString(req.body?.phone, 24);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2) {
    res.status(400).json({ error: 'Full name is required.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  if (phone && !isValidPhone(phone)) {
    res.status(400).json({ error: 'Enter a valid mobile number.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const user = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    name,
    email,
    phone,
    role: 'customer' as const,
    passwordHash: hashPassword(password),
    addresses: [],
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  saveDb(db);

  const token = signSessionToken({ uid: user.id, email: user.email, role: user.role });
  setCustomerSessionCookie(res, token);
  res.status(201).json({ user: toPublicUser(user), token });
});

app.post('/api/auth/login', authLimiter, (req, res) => {
  const db = loadDb();
  const email = sanitizeString(req.body?.email, 180).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  // Strictly block admin accounts from signing into the customer login page
  if (user.role !== 'customer') {
    res.status(403).json({ error: 'Invalid customer credentials. Administrators must use the Admin Panel.' });
    return;
  }
  const token = signSessionToken({ uid: user.id, email: user.email, role: user.role });
  setCustomerSessionCookie(res, token);
  res.json({ user: toPublicUser(user), token });
});

app.post('/api/auth/logout', (_req, res) => {
  clearCustomerSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireCustomer, (req, res) => {
  const db = loadDb();
  const session = extractCustomerSessionFromReq(req);
  const user = db.users.find((u) => u.id === session?.uid);
  if (!user) {
    res.status(401).json({ error: 'Session user not found.' });
    return;
  }
  res.json({ user: toPublicUser(user) });
});

app.post('/api/auth/change-password', requireAuth, (req, res) => {
  const db = loadDb();
  const session = getSession(req);
  const user = db.users.find((u) => u.id === session?.uid);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (!verifyPassword(currentPassword, user.passwordHash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }
  if (newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters.' });
    return;
  }
  user.passwordHash = hashPassword(newPassword);
  user.mustChangePassword = false;
  saveDb(db);
  res.json({ user: toPublicUser(user), message: 'Password updated successfully.' });
});

app.put('/api/auth/profile', requireAuth, (req, res) => {
  const db = loadDb();
  const session = getSession(req);
  const user = db.users.find((u) => u.id === session?.uid);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const name = sanitizeString(req.body?.name, 120);
  const phone = sanitizeString(req.body?.phone, 24);
  if (name.length >= 2) user.name = name;
  if (phone && isValidPhone(phone)) user.phone = phone;
  saveDb(db);
  res.json({ user: toPublicUser(user) });
});

app.post('/api/auth/addresses', requireAuth, (req, res) => {
  const db = loadDb();
  const session = getSession(req);
  const user = db.users.find((u) => u.id === session?.uid);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const addr = {
    id: `addr-${crypto.randomUUID().slice(0, 6)}`,
    label: sanitizeString(req.body?.label, 40) || 'Home',
    fullName: sanitizeString(req.body?.fullName, 120),
    phone: sanitizeString(req.body?.phone, 24),
    address: sanitizeString(req.body?.address, 400),
    city: sanitizeString(req.body?.city, 80),
    state: sanitizeString(req.body?.state, 80),
    pincode: sanitizeString(req.body?.pincode, 12),
  };
  if (!addr.fullName || !isValidPhone(addr.phone) || !addr.address || !isValidPincode(addr.pincode)) {
    res.status(400).json({ error: 'Please complete all required address fields.' });
    return;
  }
  user.addresses.push(addr);
  saveDb(db);
  res.status(201).json({ addresses: user.addresses });
});

app.delete('/api/auth/addresses/:addrId', requireAuth, (req, res) => {
  const db = loadDb();
  const session = getSession(req);
  const user = db.users.find((u) => u.id === session?.uid);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  user.addresses = user.addresses.filter((a) => a.id !== req.params.addrId);
  saveDb(db);
  res.json({ addresses: user.addresses });
});

// ==================== PUBLIC CONTENT & SETTINGS ====================

app.get('/api/settings', (_req, res) => {
  const db = loadDb();
  res.json({
    settings: db.settings,
    banners: db.banners,
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
    paymentMode: process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET ? 'live' : 'sandbox',
  });
});

app.put('/api/settings', requireAdmin, (req, res) => {
  const db = loadDb();
  const s = req.body || {};
  db.settings = {
    storeName: sanitizeString(s.storeName, 120) || db.settings.storeName,
    whatsappNumber: sanitizeString(s.whatsappNumber, 24).replace(/\D/g, '') || db.settings.whatsappNumber,
    email: isValidEmail(sanitizeString(s.email, 180)) ? sanitizeString(s.email, 180) : db.settings.email,
    address: sanitizeString(s.address, 300) || db.settings.address,
    instagramUrl: sanitizeSafeUrl(s.instagramUrl) || db.settings.instagramUrl,
    shippingCharge: Math.max(0, Number(s.shippingCharge) || 0),
    freeShippingThreshold: Math.max(0, Number(s.freeShippingThreshold) || 0),
    codEnabled: Boolean(s.codEnabled),
    shippingPolicy: sanitizeString(s.shippingPolicy, 1200) || db.settings.shippingPolicy,
    refundPolicy: sanitizeString(s.refundPolicy, 1200) || db.settings.refundPolicy,
    privacyPolicy: sanitizeString(s.privacyPolicy, 1200) || db.settings.privacyPolicy,
  };
  saveDb(db);
  res.json({ settings: db.settings });
});

app.get('/api/banners', (_req, res) => {
  const db = loadDb();
  res.json({ banners: db.banners });
});

app.put('/api/banners', requireAdmin, (req, res) => {
  const db = loadDb();
  const b = req.body || {};
  const gallery = Array.isArray(b.instagramGallery)
    ? b.instagramGallery
        .slice(0, 12)
        .map((g: { image?: string; caption?: string; link?: string }) => ({
          image: sanitizeSafeUrl(g.image),
          caption: sanitizeString(g.caption, 140),
          link: sanitizeSafeUrl(g.link) || db.settings.instagramUrl,
        }))
        .filter((g: { image: string }) => Boolean(g.image))
    : db.banners.instagramGallery;

  db.banners = {
    announcementText: sanitizeString(b.announcementText, 240),
    announcementActive: Boolean(b.announcementActive),
    heroHeading: sanitizeString(b.heroHeading, 160) || db.banners.heroHeading,
    heroSubtitle: sanitizeString(b.heroSubtitle, 400) || db.banners.heroSubtitle,
    heroImage: sanitizeSafeUrl(b.heroImage) || db.banners.heroImage,
    heroCtaPrimary: sanitizeString(b.heroCtaPrimary, 60) || 'Shop Now',
    heroCtaSecondary: sanitizeString(b.heroCtaSecondary, 60) || 'Customize Your Product',
    customSectionTitle: sanitizeString(b.customSectionTitle, 140) || db.banners.customSectionTitle,
    customSectionSubtitle: sanitizeString(b.customSectionSubtitle, 400) || db.banners.customSectionSubtitle,
    customSectionImage: sanitizeSafeUrl(b.customSectionImage) || db.banners.customSectionImage,
    aboutHeading: sanitizeString(b.aboutHeading, 140) || db.banners.aboutHeading,
    aboutBody: sanitizeString(b.aboutBody, 1200) || db.banners.aboutBody,
    instagramGallery: gallery,
  };
  saveDb(db);
  res.json({ banners: db.banners });
});

app.post('/api/newsletter', inquiryLimiter, (req, res) => {
  const db = loadDb();
  const email = sanitizeString(req.body?.email, 180).toLowerCase();
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (!db.newsletter.some((n) => n.email === email)) {
    db.newsletter.push({ email, createdAt: new Date().toISOString() });
    saveDb(db);
  }
  res.status(201).json({ message: 'Subscribed to 3D FARM updates.' });
});

// ==================== CATEGORIES ====================

app.get('/api/categories', (req, res) => {
  const db = loadDb();
  const includeInactive = req.query.all === 'true' && ['admin', 'super_admin'].includes(getSession(req)?.role || '');
  const categories = includeInactive ? db.categories : db.categories.filter((c) => c.active);
  res.json({ categories });
});

app.post('/api/categories', requireAdmin, (req, res) => {
  const db = loadDb();
  const name = sanitizeString(req.body?.name, 80);
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  const category = {
    id: `cat-${crypto.randomUUID().slice(0, 8)}`,
    name,
    slug: slugify(req.body?.slug || name),
    description: sanitizeString(req.body?.description, 400),
    image: sanitizeSafeUrl(req.body?.image) || '/src/assets/images/hero_3dfarm_studio_1798280938341.jpg',
    active: req.body?.active !== false,
    createdAt: new Date().toISOString(),
  };
  db.categories.push(category);
  saveDb(db);
  res.status(201).json({ category });
});

app.put('/api/categories/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  const category = db.categories.find((c) => c.id === req.params.id);
  if (!category) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  if (req.body?.name) category.name = sanitizeString(req.body.name, 80);
  if (req.body?.slug) category.slug = slugify(req.body.slug);
  if (typeof req.body?.description === 'string') category.description = sanitizeString(req.body.description, 400);
  if (req.body?.image) category.image = sanitizeSafeUrl(req.body.image) || category.image;
  if (typeof req.body?.active === 'boolean') category.active = req.body.active;
  saveDb(db);
  res.json({ category });
});

app.delete('/api/categories/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  db.categories = db.categories.filter((c) => c.id !== req.params.id);
  saveDb(db);
  res.json({ ok: true });
});

// ==================== PRODUCTS ====================

function enrichProductWithRatings(db: ReturnType<typeof loadDb>, product: ProductRecord) {
  const reviews = db.reviews.filter((r) => r.productId === product.id);
  const reviewCount = reviews.length;
  const averageRating =
    reviewCount > 0 ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1)) : null;
  const category = db.categories.find((c) => c.id === product.categoryId);
  return {
    ...product,
    categoryName: category?.name || 'Studio Piece',
    reviewCount,
    averageRating,
  };
}

app.get('/api/products', (req, res) => {
  const db = loadDb();
  const session = getSession(req);
  const isAdminUser = session?.role === 'admin' || session?.role === 'super_admin';
  let list = req.query.all === 'true' && isAdminUser ? [...db.products] : db.products.filter((p) => p.active);

  const search = sanitizeString(req.query.q, 100).toLowerCase();
  if (search) {
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(search) ||
        p.description.toLowerCase().includes(search) ||
        p.material.toLowerCase().includes(search) ||
        p.sku.toLowerCase().includes(search)
    );
  }
  if (req.query.category) {
    const catParam = String(req.query.category);
    const matchedCat = db.categories.find((c) => c.id === catParam || c.slug === catParam);
    list = list.filter((p) => p.categoryId === catParam || (matchedCat && p.categoryId === matchedCat.id));
  }
  if (req.query.featured === 'true') list = list.filter((p) => p.featured);
  if (req.query.bestSeller === 'true') list = list.filter((p) => p.bestSeller);
  if (req.query.newArrival === 'true') list = list.filter((p) => p.newArrival);
  if (req.query.inStock === 'true') list = list.filter((p) => p.stock > 0);
  if (req.query.minPrice) {
    const min = Number(req.query.minPrice);
    if (Number.isFinite(min)) list = list.filter((p) => p.sellingPrice >= min);
  }
  if (req.query.maxPrice) {
    const max = Number(req.query.maxPrice);
    if (Number.isFinite(max)) list = list.filter((p) => p.sellingPrice <= max);
  }

  const sort = String(req.query.sort || 'newest');
  if (sort === 'price_asc') list.sort((a, b) => a.sellingPrice - b.sellingPrice);
  else if (sort === 'price_desc') list.sort((a, b) => b.sellingPrice - a.sellingPrice);
  else if (sort === 'popular') list.sort((a, b) => Number(b.bestSeller) - Number(a.bestSeller));
  else list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json({ products: list.map((p) => enrichProductWithRatings(db, p)) });
});

app.get('/api/products/:id', (req, res) => {
  const db = loadDb();
  const product = db.products.find((p) => p.id === req.params.id || p.slug === req.params.id);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const reviews = db.reviews.filter((r) => r.productId === product.id);
  const related = db.products
    .filter((p) => p.active && p.id !== product.id && p.categoryId === product.categoryId)
    .slice(0, 3)
    .map((p) => enrichProductWithRatings(db, p));
  res.json({ product: enrichProductWithRatings(db, product), reviews, related });
});

app.post('/api/products', requireAdmin, (req, res) => {
  const db = loadDb();
  const b = req.body || {};
  const name = sanitizeString(b.name, 140);
  const sellingPrice = Number(b.sellingPrice);
  const regularPrice = Number(b.regularPrice || sellingPrice);
  if (!name || !Number.isFinite(sellingPrice) || sellingPrice < 1) {
    res.status(400).json({ error: 'Product name and valid selling price are required.' });
    return;
  }
  const product: ProductRecord = {
    id: `prod-${crypto.randomUUID().slice(0, 8)}`,
    name,
    slug: slugify(b.slug || name),
    sku: sanitizeString(b.sku, 64) || `3DF-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    categoryId: sanitizeString(b.categoryId, 64) || db.categories[0]?.id || 'cat-lighting',
    description: sanitizeString(b.description, 3000),
    regularPrice: Math.max(sellingPrice, regularPrice),
    sellingPrice: Math.round(sellingPrice),
    stock: Math.max(0, Math.floor(Number(b.stock) || 0)),
    material: sanitizeString(b.material, 120) || 'PLA+',
    dimensions: sanitizeString(b.dimensions, 120) || 'Standard',
    weight: sanitizeString(b.weight, 60) || '250 g',
    productionTime: sanitizeString(b.productionTime, 80) || '2–3 business days',
    colors: Array.isArray(b.colors) ? b.colors.map((c: unknown) => sanitizeString(c, 40)).filter(Boolean) : ['Matte White'],
    sizes: Array.isArray(b.sizes) ? b.sizes.map((s: unknown) => sanitizeString(s, 40)).filter(Boolean) : ['Standard'],
    images: Array.isArray(b.images) ? b.images.map((u: unknown) => sanitizeSafeUrl(u)).filter(Boolean) : [],
    featured: Boolean(b.featured),
    bestSeller: Boolean(b.bestSeller),
    newArrival: Boolean(b.newArrival),
    active: b.active !== false,
    isSample: false,
    createdAt: new Date().toISOString(),
  };
  db.products.unshift(product);
  saveDb(db);
  res.status(201).json({ product: enrichProductWithRatings(db, product) });
});

app.put('/api/products/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const b = req.body || {};
  if (b.name) product.name = sanitizeString(b.name, 140);
  if (b.slug) product.slug = slugify(b.slug);
  if (b.sku) product.sku = sanitizeString(b.sku, 64);
  if (b.categoryId) product.categoryId = sanitizeString(b.categoryId, 64);
  if (typeof b.description === 'string') product.description = sanitizeString(b.description, 3000);
  if (b.regularPrice !== undefined) product.regularPrice = Math.max(0, Number(b.regularPrice) || 0);
  if (b.sellingPrice !== undefined) product.sellingPrice = Math.max(1, Math.round(Number(b.sellingPrice) || 1));
  if (b.stock !== undefined) product.stock = Math.max(0, Math.floor(Number(b.stock) || 0));
  if (b.material) product.material = sanitizeString(b.material, 120);
  if (b.dimensions) product.dimensions = sanitizeString(b.dimensions, 120);
  if (b.weight) product.weight = sanitizeString(b.weight, 60);
  if (b.productionTime) product.productionTime = sanitizeString(b.productionTime, 80);
  if (Array.isArray(b.colors)) product.colors = b.colors.map((c: unknown) => sanitizeString(c, 40)).filter(Boolean);
  if (Array.isArray(b.sizes)) product.sizes = b.sizes.map((s: unknown) => sanitizeString(s, 40)).filter(Boolean);
  if (Array.isArray(b.images)) product.images = b.images.map((u: unknown) => sanitizeSafeUrl(u)).filter(Boolean);
  if (typeof b.featured === 'boolean') product.featured = b.featured;
  if (typeof b.bestSeller === 'boolean') product.bestSeller = b.bestSeller;
  if (typeof b.newArrival === 'boolean') product.newArrival = b.newArrival;
  if (typeof b.active === 'boolean') product.active = b.active;
  product.isSample = false;
  saveDb(db);
  res.json({ product: enrichProductWithRatings(db, product) });
});

app.delete('/api/products/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  db.products = db.products.filter((p) => p.id !== req.params.id);
  saveDb(db);
  res.json({ ok: true });
});

// ==================== OFFERS & COUPONS ====================

app.get('/api/offers', (req, res) => {
  const db = loadDb();
  const isAdminUser = ['admin', 'super_admin'].includes(getSession(req)?.role || '');
  const offers = req.query.all === 'true' && isAdminUser ? db.offers : getActiveOffers(db);
  res.json({ offers });
});

app.post('/api/offers', requireAdmin, (req, res) => {
  const db = loadDb();
  const b = req.body || {};
  const title = sanitizeString(b.title, 140);
  const couponCode = sanitizeString(b.couponCode, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!title || !couponCode) {
    res.status(400).json({ error: 'Offer title and coupon code are required.' });
    return;
  }
  const offer = {
    id: `off-${crypto.randomUUID().slice(0, 8)}`,
    title,
    description: sanitizeString(b.description, 400),
    bannerImage: sanitizeSafeUrl(b.bannerImage),
    discountType: b.discountType === 'fixed' ? ('fixed' as const) : ('percentage' as const),
    discountValue: Math.max(1, Number(b.discountValue) || 1),
    couponCode,
    minPurchase: Math.max(0, Number(b.minPurchase) || 0),
    maxDiscount: Math.max(0, Number(b.maxDiscount) || 0),
    productId: sanitizeString(b.productId, 64) || undefined,
    startDate: sanitizeString(b.startDate, 20) || new Date().toISOString().slice(0, 10),
    expiryDate: sanitizeString(b.expiryDate, 20),
    active: b.active !== false,
    createdAt: new Date().toISOString(),
  };
  db.offers.unshift(offer);
  saveDb(db);
  res.status(201).json({ offer });
});

app.put('/api/offers/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  const offer = db.offers.find((o) => o.id === req.params.id);
  if (!offer) {
    res.status(404).json({ error: 'Offer not found.' });
    return;
  }
  const b = req.body || {};
  if (b.title) offer.title = sanitizeString(b.title, 140);
  if (typeof b.description === 'string') offer.description = sanitizeString(b.description, 400);
  if (b.couponCode) offer.couponCode = sanitizeString(b.couponCode, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (b.discountType) offer.discountType = b.discountType === 'fixed' ? 'fixed' : 'percentage';
  if (b.discountValue !== undefined) offer.discountValue = Math.max(1, Number(b.discountValue) || 1);
  if (b.minPurchase !== undefined) offer.minPurchase = Math.max(0, Number(b.minPurchase) || 0);
  if (b.maxDiscount !== undefined) offer.maxDiscount = Math.max(0, Number(b.maxDiscount) || 0);
  if (typeof b.startDate === 'string') offer.startDate = sanitizeString(b.startDate, 20);
  if (typeof b.expiryDate === 'string') offer.expiryDate = sanitizeString(b.expiryDate, 20);
  if (typeof b.active === 'boolean') offer.active = b.active;
  saveDb(db);
  res.json({ offer });
});

app.delete('/api/offers/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  db.offers = db.offers.filter((o) => o.id !== req.params.id);
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/coupons/validate', (req, res) => {
  const db = loadDb();
  const pricing = calculateOrderPricing(db, req.body?.items || [], sanitizeString(req.body?.code, 40));
  if (pricing.error) {
    res.status(400).json({ error: pricing.error });
    return;
  }
  const activeOffer = getActiveOffers(db).find(
    (o) => o.couponCode.toUpperCase() === (pricing.appliedCoupon || '').toUpperCase()
  );
  res.json({
    valid: true,
    couponCode: pricing.appliedCoupon,
    title: activeOffer?.title || pricing.appliedCoupon,
    discountType: activeOffer?.discountType || 'fixed',
    discountValue: activeOffer?.discountValue || pricing.discount,
    subtotal: pricing.subtotal,
    discount: pricing.discount,
    shipping: pricing.shipping,
    total: pricing.total,
  });
});

// ==================== ORDERS ====================

app.post('/api/orders', (req, res) => {
  const db = loadDb();
  const session = getSession(req);
  const b = req.body || {};
  const addr = b.shippingAddress || {};
  const fullName = sanitizeString(addr.fullName, 120);
  const phone = sanitizeString(addr.phone, 24);
  const email = sanitizeString(addr.email, 180).toLowerCase();
  const address = sanitizeString(addr.address, 400);
  const city = sanitizeString(addr.city, 80);
  const state = sanitizeString(addr.state, 80);
  const pincode = sanitizeString(addr.pincode, 12);
  const notes = sanitizeString(addr.notes, 400);

  if (!fullName || !isValidPhone(phone) || !isValidEmail(email) || !address || !city || !state || !isValidPincode(pincode)) {
    res.status(400).json({ error: 'Please complete all delivery details accurately.' });
    return;
  }

  const paymentMethod = b.paymentMethod === 'cod' ? 'cod' : 'razorpay';
  if (paymentMethod === 'cod' && !db.settings.codEnabled) {
    res.status(400).json({ error: 'Cash on Delivery is currently disabled.' });
    return;
  }

  const pricing = calculateOrderPricing(db, b.items, b.couponCode);
  if (pricing.error) {
    res.status(400).json({ error: pricing.error });
    return;
  }

  const orderId = `3DF-${new Date().getFullYear().toString().slice(-2)}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();

  const order: OrderRecord = {
    id: orderId,
    userId: session?.uid,
    customerEmail: email,
    items: pricing.items,
    subtotal: pricing.subtotal,
    discount: pricing.discount,
    couponCode: pricing.appliedCoupon,
    shipping: pricing.shipping,
    total: pricing.total,
    paymentMethod,
    paymentStatus: 'Pending',
    status: paymentMethod === 'cod' ? 'Confirmed' : 'Pending',
    shippingAddress: { fullName, phone, email, address, city, state, pincode, notes },
    statusHistory: [
      {
        status: paymentMethod === 'cod' ? 'Confirmed' : 'Pending',
        note: paymentMethod === 'cod' ? 'Cash on Delivery order placed.' : 'Awaiting online payment verification.',
        at: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  if (paymentMethod === 'cod') {
    for (const item of order.items) {
      const prod = db.products.find((p) => p.id === item.productId);
      if (prod) prod.stock = Math.max(0, prod.stock - item.quantity);
    }
  }

  db.orders.unshift(order);
  saveDb(db);
  res.status(201).json({ order });
});

app.get('/api/orders', requireAuth, (req, res) => {
  const db = loadDb();
  const session = getSession(req);
  const isAdminUser = session?.role === 'admin' || session?.role === 'super_admin';
  const orders = isAdminUser
    ? db.orders
    : db.orders.filter((o) => o.userId === session?.uid || o.customerEmail.toLowerCase() === session?.email.toLowerCase());
  res.json({ orders });
});

function phoneLast10(phone: string | undefined): string {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

app.get('/api/orders/track-by-phone', (req, res) => {
  const db = loadDb();
  const rawPhone = sanitizeString(req.query.phone, 24);
  const needle = phoneLast10(rawPhone);
  if (!needle || needle.length < 10) {
    res.status(400).json({ error: 'Enter a valid 10-digit mobile number.' });
    return;
  }
  const matched = db.orders
    .filter((o) => phoneLast10(o.shippingAddress?.phone) === needle)
    .map((order) => ({
      id: order.id,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      subtotal: order.subtotal,
      discount: order.discount,
      couponCode: order.couponCode,
      shipping: order.shipping,
      total: order.total,
      items: order.items,
      trackingNumber: order.trackingNumber,
      trackingCarrier: order.trackingCarrier,
      shippingAddress: {
        fullName: order.shippingAddress?.fullName,
        city: order.shippingAddress?.city,
        state: order.shippingAddress?.state,
        pincode: order.shippingAddress?.pincode,
      },
      statusHistory: order.statusHistory,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    }));

  if (matched.length === 0) {
    res.status(404).json({ error: 'No orders found for this mobile number.' });
    return;
  }
  res.json({ orders: matched });
});

app.get('/api/orders/track/:orderId', (req, res) => {
  const db = loadDb();
  const orderId = sanitizeString(req.params.orderId, 64).toUpperCase();
  const email = sanitizeString(req.query.email, 180).toLowerCase();
  const phone = phoneLast10(sanitizeString(req.query.phone, 24));
  const order = db.orders.find((o) => o.id.toUpperCase() === orderId);
  if (!order) {
    res.status(404).json({ error: 'Order not found. Check your Order ID, mobile number, or email.' });
    return;
  }
  const session = getSession(req);
  const phoneMatches = Boolean(phone && phone.length >= 10 && phoneLast10(order.shippingAddress?.phone) === phone);
  const isAdminOrOwner =
    session?.role === 'admin' ||
    session?.role === 'super_admin' ||
    (session && order.userId === session.uid) ||
    (email && order.customerEmail.toLowerCase() === email) ||
    phoneMatches;

  if (!isAdminOrOwner) {
    // Expose safe non-PII status summary when email/phone isn't matched
    res.json({
      order: {
        id: order.id,
        status: order.status,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        trackingNumber: order.trackingNumber,
        trackingCarrier: order.trackingCarrier,
        statusHistory: order.statusHistory,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      },
    });
    return;
  }
  res.json({ order });
});

app.get('/api/orders/:id', requireAuth, (req, res) => {
  const db = loadDb();
  const session = getSession(req);
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const isAdminUser = session?.role === 'admin' || session?.role === 'super_admin';
  if (!isAdminUser && order.userId !== session?.uid && order.customerEmail.toLowerCase() !== session?.email.toLowerCase()) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  res.json({ order });
});

app.put('/api/orders/:id/status', requireAdmin, (req, res) => {
  const db = loadDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const allowed: OrderStatus[] = [
    'Pending',
    'Confirmed',
    'Processing',
    'Printing',
    'Ready to Ship',
    'Shipped',
    'Delivered',
    'Cancelled',
  ];
  const nextStatus = req.body?.status as OrderStatus;
  if (!allowed.includes(nextStatus)) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }
  order.status = nextStatus;
  if (typeof req.body?.trackingNumber === 'string') order.trackingNumber = sanitizeString(req.body.trackingNumber, 120);
  if (typeof req.body?.trackingCarrier === 'string') order.trackingCarrier = sanitizeString(req.body.trackingCarrier, 80);
  if (req.body?.paymentStatus && ['Pending', 'Paid', 'Failed', 'Refunded'].includes(req.body.paymentStatus)) {
    order.paymentStatus = req.body.paymentStatus;
  }
  order.updatedAt = new Date().toISOString();
  order.statusHistory.push({
    status: nextStatus,
    note: sanitizeString(req.body?.note, 240) || `Status updated to ${nextStatus}.`,
    at: order.updatedAt,
  });
  saveDb(db);
  res.json({ order });
});

app.post('/api/orders/:id/refund', requireAdmin, (req, res) => {
  const db = loadDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  order.paymentStatus = 'Refunded';
  order.status = 'Cancelled';
  order.updatedAt = new Date().toISOString();
  order.statusHistory.push({
    status: 'Cancelled',
    note: 'Order cancelled and marked refunded.',
    at: order.updatedAt,
  });
  const payment = db.payments.find((p) => p.orderId === order.id);
  if (payment) payment.status = 'Refunded';
  saveDb(db);
  res.json({ order });
});

// ==================== PAYMENTS (RAZORPAY) ====================

app.post('/api/payments/create-order', async (req, res) => {
  const db = loadDb();
  const orderId = sanitizeString(req.body?.orderId, 64);
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.paymentStatus === 'Paid') {
    res.status(409).json({ error: 'This order has already been paid.' });
    return;
  }

  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  const amountPaise = Math.round(order.total * 100);

  if (keyId && keySecret) {
    try {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: order.id,
          notes: { store: '3D FARM', orderId: order.id },
        }),
      });
      if (!rzpRes.ok) {
        res.status(502).json({ error: 'Unable to initialize Razorpay order. Check Razorpay credentials.' });
        return;
      }
      const rzpOrder = (await rzpRes.json()) as { id: string; amount: number; currency: string };
      const payment: PaymentRecord = {
        id: `pay-${crypto.randomUUID().slice(0, 8)}`,
        orderId: order.id,
        razorpayOrderId: rzpOrder.id,
        amount: order.total,
        currency: 'INR',
        mode: 'live',
        status: 'Pending',
        verified: false,
        createdAt: new Date().toISOString(),
      };
      db.payments.unshift(payment);
      saveDb(db);
      res.json({
        mode: 'live',
        keyId,
        razorpayOrderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        orderId: order.id,
      });
      return;
    } catch {
      res.status(502).json({ error: 'Payment gateway connection failed.' });
      return;
    }
  }

  // Transparent sandbox mode when Razorpay env secrets are not yet configured
  const sandboxOrderId = `order_sandbox_${crypto.randomBytes(6).toString('hex')}`;
  const payment: PaymentRecord = {
    id: `pay-${crypto.randomUUID().slice(0, 8)}`,
    orderId: order.id,
    razorpayOrderId: sandboxOrderId,
    amount: order.total,
    currency: 'INR',
    mode: 'sandbox',
    status: 'Pending',
    verified: false,
    createdAt: new Date().toISOString(),
  };
  db.payments.unshift(payment);
  saveDb(db);
  res.json({
    mode: 'sandbox',
    keyId: 'rzp_sandbox_preview',
    razorpayOrderId: sandboxOrderId,
    amount: amountPaise,
    currency: 'INR',
    orderId: order.id,
  });
});

app.post('/api/payments/verify', (req, res) => {
  const db = loadDb();
  const orderId = sanitizeString(req.body?.orderId, 64);
  const razorpayOrderId = sanitizeString(req.body?.razorpay_order_id, 128);
  const razorpayPaymentId = sanitizeString(req.body?.razorpay_payment_id, 128);
  const razorpaySignature = sanitizeString(req.body?.razorpay_signature, 256);

  const order = db.orders.find((o) => o.id === orderId);
  const payment = db.payments.find((p) => p.orderId === orderId && p.razorpayOrderId === razorpayOrderId);
  if (!order || !payment) {
    res.status(404).json({ error: 'Payment session not found.' });
    return;
  }
  if (payment.verified && order.paymentStatus === 'Paid') {
    res.json({ verified: true, duplicate: true, order });
    return;
  }

  if (payment.mode === 'live') {
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
    const valid = verifyHmacSignature(`${razorpayOrderId}|${razorpayPaymentId}`, razorpaySignature, keySecret);
    if (!valid) {
      payment.status = 'Failed';
      order.paymentStatus = 'Failed';
      saveDb(db);
      res.status(400).json({ error: 'Payment signature verification failed.' });
      return;
    }
  } else {
    // Sandbox mode requires explicit confirmation token matching the server-generated order ID
    if (!razorpayOrderId.startsWith('order_sandbox_') || req.body?.sandboxConfirm !== true) {
      res.status(400).json({ error: 'Sandbox payment verification declined.' });
      return;
    }
  }

  const now = new Date().toISOString();
  payment.razorpayPaymentId = razorpayPaymentId || `pay_sandbox_${crypto.randomBytes(5).toString('hex')}`;
  payment.status = 'Paid';
  payment.verified = true;
  payment.verifiedAt = now;

  order.paymentStatus = 'Paid';
  order.paymentId = payment.razorpayPaymentId;
  order.status = 'Confirmed';
  order.updatedAt = now;
  order.statusHistory.push({
    status: 'Confirmed',
    note: payment.mode === 'live' ? 'Online payment verified via Razorpay.' : 'Payment verified (Sandbox test mode).',
    at: now,
  });

  for (const item of order.items) {
    const prod = db.products.find((p) => p.id === item.productId);
    if (prod) prod.stock = Math.max(0, prod.stock - item.quantity);
  }

  saveDb(db);
  res.json({ verified: true, order, payment });
});

app.post('/api/payments/webhook', (req, res) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  const signature = String(req.headers['x-razorpay-signature'] || '');
  const rawBody = (req as Request & { rawBody?: string }).rawBody || '';
  if (!webhookSecret || !verifyHmacSignature(rawBody, signature, webhookSecret)) {
    res.status(401).json({ error: 'Invalid webhook signature.' });
    return;
  }
  const event = req.body?.event;
  if (event === 'payment.captured') {
    const entity = req.body?.payload?.payment?.entity;
    const db = loadDb();
    const payment = db.payments.find((p) => p.razorpayOrderId === entity?.order_id);
    if (payment && !payment.verified) {
      const order = db.orders.find((o) => o.id === payment.orderId);
      payment.razorpayPaymentId = entity?.id;
      payment.status = 'Paid';
      payment.verified = true;
      payment.verifiedAt = new Date().toISOString();
      if (order) {
        order.paymentStatus = 'Paid';
        order.paymentId = entity?.id;
        if (order.status === 'Pending') order.status = 'Confirmed';
      }
      saveDb(db);
    }
  }
  res.json({ received: true });
});

// ==================== CUSTOM INQUIRIES ====================

app.post('/api/inquiries', inquiryLimiter, (req, res) => {
  const db = loadDb();
  const session = getSession(req);
  const b = req.body || {};

  const customerName = sanitizeString(b.customerName, 120);
  const phone = sanitizeString(b.phone, 24);
  const email = sanitizeString(b.email, 180).toLowerCase();
  const productType = sanitizeString(b.productType, 80) || 'Custom 3D Print';
  const productName = sanitizeString(b.productName, 160);
  const dimensions = sanitizeString(b.dimensions, 120);
  const preferredColor = sanitizeString(b.preferredColor, 80);
  const quantity = Math.max(1, Math.min(10000, Math.floor(Number(b.quantity) || 1)));
  const material = sanitizeString(b.material, 80) || 'PLA+';
  const description = sanitizeString(b.description, 2000);
  const referenceImage = sanitizeSafeUrl(b.referenceImage);
  const rawAttachments = Array.isArray(b.attachments) ? b.attachments.slice(0, 5) : [];
  const attachments: { url: string; name: string; isImage: boolean }[] = [];
  for (const att of rawAttachments) {
    const url = sanitizeSafeUrl(att?.url);
    if (!url) continue;
    const ext = path.extname(url).toLowerCase();
    attachments.push({
      url,
      name: sanitizeString(att?.name, 120) || path.basename(url),
      isImage: Boolean(att?.isImage ?? imageExts.has(ext)),
    });
  }
  const primaryImage = referenceImage || attachments.find((a) => a.isImage)?.url || '';
  const pincode = sanitizeString(b.pincode, 16);

  if (!customerName || !isValidPhone(phone) || !isValidEmail(email) || !productName || !isValidPincode(pincode)) {
    res.status(400).json({ error: 'Please complete all required inquiry fields accurately.' });
    return;
  }

  const inquiryId = `INQ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();

  const inquiry = {
    id: inquiryId,
    userId: session?.uid,
    customerName,
    phone,
    email,
    productType,
    productName,
    dimensions,
    preferredColor,
    quantity,
    material,
    description,
    referenceImage: primaryImage,
    attachments,
    pincode,
    status: 'New' as InquiryStatus,
    createdAt: now,
    updatedAt: now,
  };

  db.inquiries.unshift(inquiry);
  saveDb(db);

  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host || '';
  const proto = (req.headers['x-forwarded-proto'] as string | undefined) || req.protocol || 'https';
  const origin = process.env.APP_URL?.trim().replace(/\/$/, '') || (host ? `${proto}://${host.split(',')[0].trim()}` : '');
  const toAbsUrl = (u: string) => (u.startsWith('/') && origin ? `${origin}${u}` : u);

  const fileLines: string[] = [];
  if (attachments.length > 0) {
    attachments.forEach((a, idx) => {
      fileLines.push(`Attachment ${idx + 1} (${a.name}): ${toAbsUrl(a.url)}`);
    });
  } else if (primaryImage) {
    fileLines.push(`Reference Image: ${toAbsUrl(primaryImage)}`);
  }

  const message = [
    `Hello 3D FARM! I submitted a custom 3D printing inquiry.`,
    `Inquiry ID: ${inquiry.id}`,
    `Name: ${inquiry.customerName}`,
    `Phone: ${inquiry.phone}`,
    `Email: ${inquiry.email}`,
    `Product: ${inquiry.productName} (${inquiry.productType})`,
    `Quantity: ${inquiry.quantity}`,
    `Dimensions: ${inquiry.dimensions || 'To be discussed'}`,
    `Material: ${inquiry.material} · Color: ${inquiry.preferredColor || 'Open'}`,
    `PIN Code: ${inquiry.pincode}`,
    `Details: ${inquiry.description || 'See attached file(s)'}`,
    ...fileLines,
  ].join('\n');

  const studioWa = db.settings.whatsappNumber || '917219842734';
  res.status(201).json({
    inquiry,
    whatsappNumber: studioWa,
    whatsappUrl: buildWhatsappUrl(studioWa, message),
  });
});

app.get('/api/inquiries', requireAdmin, (_req, res) => {
  const db = loadDb();
  res.json({ inquiries: db.inquiries });
});

app.get('/api/inquiries/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  const inquiry = db.inquiries.find((i) => i.id === req.params.id);
  if (!inquiry) {
    res.status(404).json({ error: 'Inquiry not found.' });
    return;
  }
  res.json({ inquiry });
});

app.put('/api/inquiries/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  const inquiry = db.inquiries.find((i) => i.id === req.params.id);
  if (!inquiry) {
    res.status(404).json({ error: 'Inquiry not found.' });
    return;
  }
  const allowed: InquiryStatus[] = ['New', 'Contacted', 'Quotation Sent', 'Approved', 'In Production', 'Completed', 'Rejected'];
  if (req.body?.status && allowed.includes(req.body.status)) {
    inquiry.status = req.body.status;
  }
  if (req.body?.quotationAmount !== undefined) {
    inquiry.quotationAmount = Math.max(0, Math.round(Number(req.body.quotationAmount) || 0));
  }
  if (typeof req.body?.internalNotes === 'string') {
    inquiry.internalNotes = sanitizeString(req.body.internalNotes, 2000);
  }
  inquiry.updatedAt = new Date().toISOString();
  saveDb(db);

  const quoteMsg = [
    `Hello ${inquiry.customerName},`,
    `Here is your quotation from 3D FARM for Inquiry ${inquiry.id} (${inquiry.productName}):`,
    `Quantity: ${inquiry.quantity} · Material: ${inquiry.material}`,
    `Quoted Amount: ₹${inquiry.quotationAmount ?? 'TBD'}`,
    `Status: ${inquiry.status}`,
    `Reply to confirm and begin production.`,
  ].join('\n');

  res.json({
    inquiry,
    customerWhatsappUrl: buildWhatsappUrl(inquiry.phone, quoteMsg),
  });
});

app.delete('/api/inquiries/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  db.inquiries = db.inquiries.filter((i) => i.id !== req.params.id);
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/inquiries/:id/convert-to-order', requireAdmin, (req, res) => {
  const db = loadDb();
  const inquiry = db.inquiries.find((i) => i.id === req.params.id);
  if (!inquiry) {
    res.status(404).json({ error: 'Inquiry not found.' });
    return;
  }
  if (inquiry.convertedOrderId) {
    res.status(409).json({ error: 'Inquiry already converted to an order.' });
    return;
  }
  const amount = Math.round(Number(req.body?.amount || inquiry.quotationAmount || 0));
  if (amount <= 0) {
    res.status(400).json({ error: 'Enter a valid quotation amount before converting to an order.' });
    return;
  }
  const orderId = `3DF-C${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  const order: OrderRecord = {
    id: orderId,
    userId: inquiry.userId,
    customerEmail: inquiry.email,
    items: [
      {
        productId: inquiry.id,
        name: `Custom Print: ${inquiry.productName}`,
        image: inquiry.referenceImage || '/src/assets/images/product_custom_prototype_1798280941960.jpg',
        sku: inquiry.id,
        unitPrice: Math.round(amount / inquiry.quantity),
        quantity: inquiry.quantity,
        selectedColor: inquiry.preferredColor,
        selectedSize: inquiry.dimensions,
      },
    ],
    subtotal: amount,
    discount: 0,
    shipping: 0,
    total: amount,
    paymentMethod: 'cod',
    paymentStatus: 'Pending',
    status: 'Confirmed',
    shippingAddress: {
      fullName: inquiry.customerName,
      phone: inquiry.phone,
      email: inquiry.email,
      address: 'Confirmed via WhatsApp quotation',
      city: 'India',
      state: '',
      pincode: inquiry.pincode,
      notes: inquiry.description,
    },
    statusHistory: [{ status: 'Confirmed', note: `Converted from custom inquiry ${inquiry.id}.`, at: now }],
    createdAt: now,
    updatedAt: now,
  };
  db.orders.unshift(order);
  inquiry.status = 'In Production';
  inquiry.convertedOrderId = orderId;
  inquiry.updatedAt = now;
  saveDb(db);
  res.status(201).json({ order, inquiry });
});

// ==================== CUSTOMERS ====================

app.get('/api/customers', requireAdmin, (_req, res) => {
  const db = loadDb();
  const customers = db.users
    .filter((u) => u.role === 'customer')
    .map((u) => {
      const userOrders = db.orders.filter(
        (o) => o.userId === u.id || o.customerEmail.toLowerCase() === u.email.toLowerCase()
      );
      return {
        ...toPublicUser(u),
        orderCount: userOrders.length,
        totalSpent: userOrders.filter((o) => o.paymentStatus !== 'Refunded').reduce((sum, o) => sum + o.total, 0),
      };
    });
  res.json({ customers });
});

app.get('/api/customers/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }
  const orders = db.orders.filter(
    (o) => o.userId === user.id || o.customerEmail.toLowerCase() === user.email.toLowerCase()
  );
  res.json({ customer: toPublicUser(user), orders });
});

// ==================== REVIEWS & WISHLIST ====================

app.get('/api/reviews', (req, res) => {
  const db = loadDb();
  const productId = sanitizeString(req.query.productId, 64);
  const reviews = productId ? db.reviews.filter((r) => r.productId === productId) : db.reviews;
  res.json({ reviews });
});

app.post('/api/reviews', requireAuth, (req, res) => {
  const db = loadDb();
  const session = getSession(req);
  const user = db.users.find((u) => u.id === session?.uid);
  const productId = sanitizeString(req.body?.productId, 64);
  const rating = Math.round(Number(req.body?.rating));
  const comment = sanitizeString(req.body?.comment, 1500);
  if (!user || !productId || rating < 1 || rating > 5 || comment.length < 3) {
    res.status(400).json({ error: 'Please provide a valid rating (1–5) and review comment.' });
    return;
  }
  const purchased = db.orders.some(
    (o) =>
      (o.userId === user.id || o.customerEmail.toLowerCase() === user.email.toLowerCase()) &&
      o.items.some((i) => i.productId === productId)
  );
  const review = {
    id: `rev-${crypto.randomUUID().slice(0, 8)}`,
    productId,
    userId: user.id,
    customerName: user.name,
    rating,
    comment,
    verifiedPurchase: purchased,
    createdAt: new Date().toISOString(),
  };
  db.reviews.unshift(review);
  saveDb(db);
  res.status(201).json({ review });
});

app.get('/api/wishlist', requireAuth, (req, res) => {
  const db = loadDb();
  const session = getSession(req);
  res.json({ productIds: db.wishlists[session!.uid] || [] });
});

app.post('/api/wishlist/toggle', requireAuth, (req, res) => {
  const db = loadDb();
  const session = getSession(req);
  const productId = sanitizeString(req.body?.productId, 64);
  if (!productId) {
    res.status(400).json({ error: 'Product ID required.' });
    return;
  }
  const list = new Set(db.wishlists[session!.uid] || []);
  if (list.has(productId)) list.delete(productId);
  else list.add(productId);
  db.wishlists[session!.uid] = Array.from(list);
  saveDb(db);
  res.json({ productIds: db.wishlists[session!.uid] });
});

// ==================== ADMIN ANALYTICS ====================

app.get('/api/admin/stats', requireAdmin, (_req, res) => {
  const db = loadDb();
  const validOrders = db.orders.filter((o) => o.status !== 'Cancelled' && o.paymentStatus !== 'Refunded');
  const totalRevenue = validOrders.reduce((sum, o) => sum + o.total, 0);
  const pendingOrders = db.orders.filter((o) => ['Pending', 'Confirmed', 'Processing', 'Printing'].includes(o.status)).length;
  const newInquiries = db.inquiries.filter((i) => i.status === 'New').length;
  const activeOffers = getActiveOffers(db).length;

  // Monthly revenue series (last 6 months)
  const months: { month: string; revenue: number; orders: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const key = d.toISOString().slice(0, 7);
    const label = d.toLocaleString('en-US', { month: 'short' });
    const monthOrders = validOrders.filter((o) => o.createdAt.slice(0, 7) === key);
    months.push({
      month: label,
      revenue: monthOrders.reduce((s, o) => s + o.total, 0),
      orders: monthOrders.length,
    });
  }

  // Best-selling products from real orders
  const productTotals = new Map<string, { name: string; sold: number; revenue: number }>();
  for (const order of validOrders) {
    for (const item of order.items) {
      const existing = productTotals.get(item.productId) || { name: item.name, sold: 0, revenue: 0 };
      existing.sold += item.quantity;
      existing.revenue += item.unitPrice * item.quantity;
      productTotals.set(item.productId, existing);
    }
  }
  const bestSellers = Array.from(productTotals.values())
    .sort((a, b) => b.sold - a.sold)
    .slice(0, 5);

  res.json({
    stats: {
      totalRevenue,
      totalOrders: db.orders.length,
      totalProducts: db.products.length,
      totalCustomers: db.users.filter((u) => u.role === 'customer').length,
      pendingOrders,
      newInquiries,
      activeOffers,
    },
    monthlySeries: months,
    bestSellers,
  });
});

// ==================== UPLOADS ====================

app.post('/api/uploads/product-image', requireAdmin, (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err || !req.file) {
      res.status(400).json({ error: err?.message || 'Image upload failed.' });
      return;
    }
    res.status(201).json({ url: `/uploads/${req.file.filename}` });
  });
});

app.post('/api/uploads/inquiry-image', inquiryLimiter, (req, res) => {
  inquiryUpload.single('image')(req, res, (err) => {
    if (err || !req.file) {
      res.status(400).json({ error: err?.message || 'File upload failed.' });
      return;
    }
    const ext = path.extname(req.file.filename).toLowerCase();
    res.status(201).json({
      url: `/uploads/${req.file.filename}`,
      name: sanitizeString(req.file.originalname, 120) || req.file.filename,
      ext,
      size: req.file.size,
      isImage: imageExts.has(ext),
    });
  });
});

// Health check endpoint for Render / load balancers
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: '3d-farm',
    env: process.env.NODE_ENV || 'development',
    firebaseProject: process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'gymmangmentsysyem',
    timestamp: new Date().toISOString(),
  });
});

// Unknown API routes return clean JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

// Mount Vite in dev, static dist in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`3D FARM server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
