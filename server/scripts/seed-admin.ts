import 'dotenv/config';
import crypto from 'node:crypto';
import { loadDb, saveDb } from '../store.ts';
import { hashPassword, isValidEmail } from '../security.ts';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

if (!email || !password) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in your environment before running seed-admin.ts.');
  process.exit(1);
}

if (!isValidEmail(email)) {
  console.error('ADMIN_EMAIL must be a valid email address.');
  process.exit(1);
}

if (password.length < 6) {
  console.error('ADMIN_PASSWORD must be at least 6 characters.');
  process.exit(1);
}

const db = loadDb();
const existing = db.users.find((u) => u.email.toLowerCase() === email);

if (existing) {
  existing.role = 'super_admin';
  existing.passwordHash = hashPassword(password);
  existing.mustChangePassword = true;
  console.log(`Updated admin account for ${email} (password change required on first login).`);
} else {
  db.users.push({
    id: `adm-${crypto.randomUUID().slice(0, 8)}`,
    name: '3D FARM Admin',
    email,
    phone: db.settings.whatsappNumber,
    role: 'super_admin',
    passwordHash: hashPassword(password),
    mustChangePassword: true,
    addresses: [],
    createdAt: new Date().toISOString(),
  });
  console.log(`Seeded admin account for ${email} (password change required on first login).`);
}

db.adminClaimed = true;
saveDb(db);
