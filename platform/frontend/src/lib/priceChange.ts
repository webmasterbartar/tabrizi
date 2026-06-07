import { toEnglishDigits } from './formatFa';

export function formatChangePercent(raw: string | number | null | undefined): {
  up: boolean;
  text: string;
} | null {
  if (raw == null || raw === '') return null;
  const n = Number(toEnglishDigits(String(raw)).replace(/,/g, '.'));
  if (!Number.isFinite(n)) return null;
  const up = n >= 0;
  const abs = Math.abs(n);
  const text = `${up ? '+' : '−'}${abs.toLocaleString('fa-IR', { maximumFractionDigits: 2 })}٪`;
  return { up, text };
}
