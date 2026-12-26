export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount || 0));
}

export function getDiscountPercent(regularPrice: number, sellingPrice: number): number {
  if (!regularPrice || regularPrice <= sellingPrice) return 0;
  return Math.round(((regularPrice - sellingPrice) / regularPrice) * 100);
}

export function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function normalizeWhatsappDigits(phone: string | undefined): string {
  const digits = (phone || '917219842734').replace(/\D/g, '');
  if (!digits) return '917219842734';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function formatWhatsappDisplay(phone: string | undefined): string {
  const digits = normalizeWhatsappDigits(phone);
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2)}`;
  }
  return `+${digits}`;
}

export function buildWhatsappLink(phone: string, message: string): string {
  const digits = normalizeWhatsappDigits(phone);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function safeImageUrl(url: string | undefined): string {
  if (!url) return '';
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return url;
  } catch {
    return '';
  }
  return '';
}
