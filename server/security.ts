import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { UserRole } from './types.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SECRET;
}

export const CUSTOMER_COOKIE_NAME = '3dfarm_session';
export const ADMIN_COOKIE_NAME = '3dfarm_admin_session';
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export interface SessionPayload {
  uid: string;
  email: string;
  role: UserRole;
  exp: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt:')) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const full: SessionPayload = { ...payload, exp: Date.now() + TOKEN_TTL_MS };
  const data = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(data)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.uid || !parsed.role || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function appendCookie(res: Response, cookieValue: string): void {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', cookieValue);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieValue]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieValue]);
  }
}

export function setCustomerSessionCookie(res: Response, token: string): void {
  const maxAge = Math.floor(TOKEN_TTL_MS / 1000);
  appendCookie(
    res,
    `${CUSTOMER_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${maxAge}; Secure; SameSite=None; Partitioned`
  );
}

export function clearCustomerSessionCookie(res: Response): void {
  appendCookie(
    res,
    `${CUSTOMER_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; Secure; SameSite=None; Partitioned`
  );
}

export function setAdminSessionCookie(res: Response, token: string): void {
  const maxAge = Math.floor(TOKEN_TTL_MS / 1000);
  appendCookie(
    res,
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${maxAge}; Secure; SameSite=None; Partitioned`
  );
}

export function clearAdminSessionCookie(res: Response): void {
  appendCookie(
    res,
    `${ADMIN_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; Secure; SameSite=None; Partitioned`
  );
}

export function extractBearerToken(req: Request): SessionPayload | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return verifySessionToken(authHeader.slice(7).trim());
  }
  return null;
}

export function extractCustomerSessionFromReq(req: Request): SessionPayload | null {
  const bearer = extractBearerToken(req);
  if (bearer && bearer.role === 'customer') return bearer;
  const cookies = parseCookies(req.headers.cookie);
  const cookiePayload = verifySessionToken(cookies[CUSTOMER_COOKIE_NAME]);
  if (cookiePayload && cookiePayload.role === 'customer') return cookiePayload;
  return null;
}

export function extractAdminSessionFromReq(req: Request): SessionPayload | null {
  const bearer = extractBearerToken(req);
  if (bearer && (bearer.role === 'admin' || bearer.role === 'super_admin')) return bearer;
  const cookies = parseCookies(req.headers.cookie);
  const cookiePayload = verifySessionToken(cookies[ADMIN_COOKIE_NAME]);
  if (cookiePayload && (cookiePayload.role === 'admin' || cookiePayload.role === 'super_admin')) return cookiePayload;
  return null;
}

export function extractSessionFromReq(req: Request): SessionPayload | null {
  const portal = String(req.headers['x-portal'] || '').toLowerCase();
  if (portal === 'admin') return extractAdminSessionFromReq(req);
  if (portal === 'customer') return extractCustomerSessionFromReq(req);
  return extractAdminSessionFromReq(req) || extractCustomerSessionFromReq(req);
}

export function verifyCsrfForCookieMutations(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    next();
    return;
  }
  if (req.path === '/api/payments/webhook') {
    next();
    return;
  }
  const usesBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
  const cookies = parseCookies(req.headers.cookie);
  const hasCookie = Boolean(cookies[CUSTOMER_COOKIE_NAME] || cookies[ADMIN_COOKIE_NAME]);
  if (!hasCookie || usesBearer) {
    next();
    return;
  }
  if (req.headers['x-requested-with'] === '3DFarm') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host.split(',')[0].trim()) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }
  res.status(403).json({ error: 'Cross-origin request rejected' });
}

export function sanitizeString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

export function sanitizeSafeUrl(val: unknown, maxLen = 500): string {
  const str = sanitizeString(val, maxLen);
  if (!str) return '';
  if (str.startsWith('/') && !str.startsWith('//')) return str;
  try {
    const parsed = new URL(str);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return str;
    }
  } catch {
    return '';
  }
  return '';
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 180;
}

export function isValidPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s\-+()]/g, '');
  return /^\d{7,15}$/.test(cleaned);
}

export function isValidPincode(pincode: string): boolean {
  return /^\d{5,8}$/.test(pincode.trim());
}

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 120) || 'item'
  );
}

export function verifyHmacSignature(payload: string, signature: string, secret: string): boolean {
  if (!payload || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip =
      ((req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0] || req.socket.remoteAddress || 'anon').trim();
    const key = `${req.baseUrl}:${ip}`;
    const now = Date.now();
    const existing = rateBuckets.get(key);
    if (!existing || now > existing.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (existing.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please slow down and try again.' });
      return;
    }
    existing.count += 1;
    next();
  };
}
