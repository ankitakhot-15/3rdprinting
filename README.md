# 3D FARM — Full-Stack E-Commerce Platform & Admin Panel

Complete storefront, custom 3D product inquiry workflow, WhatsApp quotation handoff, Razorpay payment verification, customer accounts, and role-protected admin dashboard for **3D FARM**.

- Instagram: https://www.instagram.com/_3d_farm_/
- WhatsApp: +91 7219842734

## Project Structure

- `server.ts` — Express REST API server mounting Vite in development and serving `dist/` in production.
- `server/types.ts` — Shared backend entity types.
- `server/security.ts` — `scrypt` password hashing, HMAC-signed session tokens, CSRF origin checks, rate limiting, and input sanitization.
- `server/store.ts` — Atomic persistent JSON store with sample starter listings and server-side cart/coupon pricing calculation.
- `server/scripts/seed-admin.ts` — Standalone backend script for securely seeding the initial administrator account from environment variables.
- `firebase-blueprint.json` — Schema blueprint for all 13 Firestore collections (`users`, `admins`, `categories`, `products`, `orders`, `payments`, `inquiries`, `offers`, `coupons`, `reviews`, `banners`, `settings`, `wishlists`).
- `firestore.rules` — Hardened Firestore security rules enforcing RBAC and PII/price protection.
- `src/` — React + Vite + Tailwind CSS + Framer Motion + Recharts storefront and `/admin` console.

## Local Setup

1. Copy `.env.example` to `.env` and fill in your secrets as needed (never commit `.env`).
2. Install dependencies: `npm install`
3. Start the full-stack server on port 3000: `npm run dev`
4. Optional — seed an admin account from environment variables:
   `ADMIN_EMAIL="your-admin@example.com" ADMIN_PASSWORD="your-strong-password" npm run seed:admin`
   Alternatively, open `/admin/login` on first run to claim your admin password securely right in the UI (the setup route locks automatically once claimed).

## Firebase Setup

1. Set `VITE_FIREBASE_*` values in `.env` for project `gymmangmentsysyem`.
2. Deploy `firestore.rules` from Firebase Console or via Firebase CLI (`firebase deploy --only firestore:rules`).
3. Review and test the security rules in the Firebase Emulator before opening traffic broadly.

## Razorpay Setup

Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in your server environment. When unset, checkout runs in a clearly labeled **Sandbox Verification Mode** so you can test order placement, payment verification, and stock updates safely. Never store card numbers or CVV values.

## Deploy on Render

This repository includes a ready-to-use `render.yaml` Blueprint and production server bundle scripts (`npm run build:render` / `npm run start:render`) with Firebase project **`gymmangmentsysyem`** pre-configured.

1. Push this project to a GitHub repository.
2. Open [Render Dashboard](https://dashboard.render.com) → **New +** → **Blueprint** (or **Web Service**), connect your repo, and select branch `main`.
3. Render automatically picks up `render.yaml`:
   - **Build Command:** `npm install --include=dev && npm run build:render`
   - **Start Command:** `npm run start:render`
   - **Health Check Path:** `/api/health`
   - **Public Firebase Web App Config:** already pre-filled for `gymmangmentsysyem` (`projectId: gymmangmentsysyem`, `appId: 1:909822705729:web:876b711f7e227526b606c0`).
   - **`SESSION_SECRET`:** auto-generated securely by Render.
4. Set these private environment variables in Render (**Environment** tab) as needed:
   - `APP_URL`: your Render URL (e.g. `https://3d-farm-store.onrender.com`) — used for absolute image/PDF links in WhatsApp inquiry messages.
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD` *(optional)* — or simply open `/admin/login` on first visit to claim your admin password securely.
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` *(optional — omit for Sandbox Verification Mode)*.
   - `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` *(optional — only if using server-side Firebase Admin SDK)*.
5. **Important — Persistent Storage:** Render's free tier resets local disk (`data/` and `uploads/`) on redeploy/restart. On a paid Render instance, uncomment the `disk` section in `render.yaml` (or store catalog/media in Firebase Firestore & Storage) to persist orders and uploaded files across deploys.
6. After deploying, verify `https://your-service.onrender.com/api/health` returns `{"ok": true}` and open `/admin/login` to claim or sign in as admin.

## Key REST API Endpoints

- **Health**: `GET /api/health`
- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/auth/admin/status`, `POST /api/auth/admin/setup`, `POST /api/auth/admin/login`, `GET /api/auth/admin/me`, `POST /api/auth/admin/logout`, `POST /api/auth/change-password`, `PUT /api/auth/profile`, `POST /api/auth/addresses`, `DELETE /api/auth/addresses/:addrId`
- **Products & Categories**: `GET/POST /api/products`, `GET/PUT/DELETE /api/products/:id`, `GET/POST /api/categories`, `PUT/DELETE /api/categories/:id`
- **Orders & Tracking**: `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id`, `GET /api/orders/track/:orderId`, `GET /api/orders/track-by-phone`, `PUT /api/orders/:id/status`, `POST /api/orders/:id/refund`
- **Payments**: `POST /api/payments/create-order`, `POST /api/payments/verify`, `POST /api/payments/webhook`
- **Custom Inquiries**: `POST /api/inquiries`, `GET /api/inquiries`, `GET/PUT/DELETE /api/inquiries/:id`, `POST /api/inquiries/:id/convert-to-order`
- **Offers & Coupons**: `GET/POST /api/offers`, `PUT/DELETE /api/offers/:id`, `POST /api/coupons/validate`
- **Customers, Reviews, Wishlist, Content & Settings**: `GET /api/customers`, `GET/POST /api/reviews`, `GET /api/wishlist`, `POST /api/wishlist/toggle`, `GET/PUT /api/settings`, `GET/PUT /api/banners`, `GET /api/admin/stats`, `POST /api/newsletter`
- **Uploads**: `POST /api/uploads/product-image` (JPG/PNG/WebP, max 12 MB), `POST /api/uploads/inquiry-image` (PNG/JPG/JPEG/WebP/GIF/BMP/PDF/STL/OBJ/3MF/STEP/STP/ZIP, max 20 MB)

