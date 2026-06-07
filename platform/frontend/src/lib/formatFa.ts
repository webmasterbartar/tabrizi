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

export function parseRialNumber(value: string | number): number {
  if (typeof value === 'number') return value;
  return Number(toEnglishDigits(String(value)).replace(/[^\d.]/g, '')) || 0;
}

export function formatNumberFa(value: string | number, maxFraction = 0): string {
  const n = typeof value === 'number' ? value : parseRialNumber(value);
  return n.toLocaleString('fa-IR', { maximumFractionDigits: maxFraction });
}

export function formatMoneyFa(rial: string | number): string {
  return formatNumberFa(rial, 0);
}

export function unitLabel(unit: string): string {
  return unit === 'COUNT' ? '۱ عدد' : '۱ گرم';
}
