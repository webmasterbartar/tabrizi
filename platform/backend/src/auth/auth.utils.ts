import { createHash, randomBytes } from 'crypto';

/** شماره موبایل ایران → فرم یکسان ۰۹xxxxxxxxx */
export function normalizeIranPhone(raw: string): string {
  let digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('98') && digits.length === 12) {
    digits = '0' + digits.slice(2);
  }
  if (digits.startsWith('9') && digits.length === 10) {
    digits = '0' + digits;
  }
  if (!/^09\d{9}$/.test(digits)) {
    throw new Error('INVALID_PHONE');
  }
  return digits;
}

export function generateRefreshToken(): string {
  return randomBytes(48).toString('base64url');
}

export function hashOpaqueToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/** تبدیل رشتهٔ expires مثل 15m یا 7d به میلی‌ثانیه */
export function parseExpiresToMs(exp: string): number {
  const m = String(exp).trim().match(/^(\d+)\s*([smhd])$/i);
  if (!m) return 15 * 60 * 1000;
  const n = parseInt(m[1], 10);
  switch (m[2].toLowerCase()) {
    case 's':
      return n * 1000;
    case 'm':
      return n * 60 * 1000;
    case 'h':
      return n * 3600 * 1000;
    case 'd':
      return n * 86400 * 1000;
    default:
      return n * 60 * 1000;
  }
}
