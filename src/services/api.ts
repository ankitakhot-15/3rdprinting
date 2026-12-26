import axios from 'axios';

// Separate in-memory Bearer tokens for customer storefront vs admin dashboard
let customerMemoryToken: string | null = null;
let adminMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  customerMemoryToken = token;
}

export function setAdminAuthToken(token: string | null): void {
  adminMemoryToken = token;
}

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'X-Requested-With': '3DFarm',
    'X-Portal': 'customer',
  },
});

api.interceptors.request.use((config) => {
  if (customerMemoryToken) {
    config.headers.Authorization = `Bearer ${customerMemoryToken}`;
  }
  return config;
});

export const adminApi = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'X-Requested-With': '3DFarm',
    'X-Portal': 'admin',
  },
});

adminApi.interceptors.request.use((config) => {
  if (adminMemoryToken) {
    config.headers.Authorization = `Bearer ${adminMemoryToken}`;
  }
  return config;
});

export function extractErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(err)) {
    const msg = err.response?.data?.error;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
