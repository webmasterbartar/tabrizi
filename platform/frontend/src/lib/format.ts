export function toEnglishDigits(value: string): string {
  const persian = '۰۱۲۳۴۵۶۷۸۹';
  const arabic = '٠١٢٣٤٥٦٧٨٩';
  return String(value ?? '')
    .replace(/[۰-۹]/g, (ch) => {
      const i = persian.indexOf(ch);
      return i >= 0 ? String(i) : ch;
    })
    .replace(/[٠-٩]/g, (ch) => {
      const i = arabic.indexOf(ch);
      return i >= 0 ? String(i) : ch;
    });
}

export function normalizePhone(raw: string): string {
  let digits = toEnglishDigits(raw).replace(/\D/g, '');
  if (digits.startsWith('98') && digits.length === 12) {
    digits = `0${digits.slice(2)}`;
  }
  if (digits.startsWith('9') && digits.length === 10) {
    digits = `0${digits}`;
  }
  if (!/^09\d{9}$/.test(digits)) {
    throw new Error('شماره موبایل معتبر نیست');
  }
  return digits;
}

export function parseAmount(raw: string): string {
  return toEnglishDigits(raw).replace(/[^\d.]/g, '');
}

export function formatRial(value: string | number): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return `${n.toLocaleString('fa-IR')} ریال`;
}

export function formatGram(value: string | number, maxDigits = 4): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return `${n.toLocaleString('fa-IR', { maximumFractionDigits: maxDigits })} گرم`;
}

export function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('fa-IR', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}
