import type { PriceInstrument } from '../api/types';
import { formatMoneyFa, parseRialNumber } from './formatFa';

export const GRAMS_PER_MESGHAL = 4.6083;

export function isGoldGramInstrument(inst: {
  slug?: string;
  unit?: string;
  category?: string;
  unitLabel?: string;
} | null | undefined): boolean {
  if (!inst) return false;
  if (inst.unit === 'COUNT') return false;
  if (inst.unitLabel?.includes('عدد')) return false;
  if (inst.category === 'GOLD' || inst.category === 'BAR') return true;
  const slug = String(inst.slug ?? '');
  if (/^gold-|^melted-gold|^bar-/i.test(slug)) return true;
  return inst.unit === 'GRAM';
}

export function rialPerGramToMesghal(rialPerGram: string | number): number {
  const perGram = parseRialNumber(rialPerGram);
  if (!(perGram > 0)) return 0;
  return Math.round(perGram * GRAMS_PER_MESGHAL);
}

export function unitLabelFa(unit: string, slug?: string): string {
  if (slug === 'bar-100g') return '۱ شمش (۱۰۰ گرم)';
  return unit === 'COUNT' ? '۱ عدد' : '۱ گرم';
}

export function formatGoldPriceLine(rialPerGram: string | number): string {
  return `${formatMoneyFa(rialPerGram)} ریال / گرم · ${formatMoneyFa(rialPerGramToMesghal(rialPerGram))} ریال / مثقال`;
}

export function buildSeriesFromBuy(buyNum: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < 10; i++) {
    const wave = Math.sin(i * 0.85) * buyNum * 0.004;
    out.push(Math.round(buyNum * (0.992 + (i / 9) * 0.016) + wave));
  }
  return out;
}

export function chartMetaFromBuy(buyNum: number) {
  const high = Math.round(buyNum * 1.012);
  const low = Math.round(buyNum * 0.988);
  const avg = Math.round((high + low) / 2);
  const change = ((buyNum - avg) / avg) * 100;
  const sign = change >= 0 ? '+' : '−';
  return {
    high,
    low,
    avg,
    change: `${sign}${Math.abs(change).toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪`,
    series: buildSeriesFromBuy(buyNum),
  };
}

export type HomePriceRow = {
  instrument: PriceInstrument;
  buyFa: string;
  sellFa: string;
  buyNum: number;
  sellNum: number;
  unitLabel: string;
  isGoldGram: boolean;
  meta: ReturnType<typeof chartMetaFromBuy>;
  timeFa: string;
};

export function toHomePriceRow(inst: PriceInstrument): HomePriceRow | null {
  if (!inst.price) return null;
  const buyNum = parseRialNumber(inst.price.buy);
  const sellNum = parseRialNumber(inst.price.sell);
  if (!(buyNum > 0)) return null;
  const isGoldGram = isGoldGramInstrument(inst);
  const now = new Date();
  return {
    instrument: inst,
    buyFa: formatMoneyFa(inst.price.buy),
    sellFa: formatMoneyFa(inst.price.sell),
    buyNum,
    sellNum,
    unitLabel: unitLabelFa(inst.unit, inst.slug),
    isGoldGram,
    meta: chartMetaFromBuy(buyNum),
    timeFa: now.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
  };
}
