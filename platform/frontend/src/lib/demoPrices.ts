import type { PriceInstrument } from '../api/types';

/** قیمت‌های نمایشی — وقتی API در دسترس نیست یا خالی است */
export function getDemoPrices(): PriceInstrument[] {
  const updatedAt = new Date().toISOString();
  const p = (buy: number, sell: number, changePercent: string | null = null) => ({
    buy: String(buy),
    sell: String(sell),
    changePercent,
    updatedAt,
  });

  return [
    {
      id: 'demo-gold-18',
      slug: 'gold-18',
      nameFa: 'طلای ۱۸ عیار',
      category: 'GOLD',
      unit: 'GRAM',
      isActive: true,
      displayOrder: 1,
      price: p(42_850_000, 42_900_000, '+0.8'),
    },
    {
      id: 'demo-gold-24',
      slug: 'gold-24',
      nameFa: 'طلای ۲۴ عیار',
      category: 'GOLD',
      unit: 'GRAM',
      isActive: true,
      displayOrder: 2,
      price: p(57_130_000, 57_200_000, '+1.1'),
    },
    {
      id: 'demo-melted',
      slug: 'melted-gold',
      nameFa: 'طلای آب‌شده',
      category: 'GOLD',
      unit: 'GRAM',
      isActive: true,
      displayOrder: 3,
      price: p(42_780_000, 42_840_000, '-0.3'),
    },
    {
      id: 'demo-coin-emami',
      slug: 'coin-emami',
      nameFa: 'سکه امامی',
      category: 'COIN',
      unit: 'COUNT',
      isActive: true,
      displayOrder: 4,
      price: p(512_000_000, 514_500_000, '+1.9'),
    },
    {
      id: 'demo-coin-bahar',
      slug: 'coin-bahar',
      nameFa: 'سکه بهار آزادی',
      category: 'COIN',
      unit: 'COUNT',
      isActive: true,
      displayOrder: 5,
      price: p(505_000_000, 508_000_000, '+1.5'),
    },
    {
      id: 'demo-coin-half',
      slug: 'coin-half',
      nameFa: 'نیم سکه',
      category: 'COIN',
      unit: 'COUNT',
      isActive: true,
      displayOrder: 6,
      price: p(286_000_000, 288_000_000, '+0.4'),
    },
    {
      id: 'demo-coin-quarter',
      slug: 'coin-quarter',
      nameFa: 'ربع سکه',
      category: 'COIN',
      unit: 'COUNT',
      isActive: true,
      displayOrder: 7,
      price: p(176_000_000, 178_000_000, '-0.6'),
    },
    {
      id: 'demo-coin-gerami',
      slug: 'coin-gerami',
      nameFa: 'سکه گرمی',
      category: 'COIN',
      unit: 'COUNT',
      isActive: true,
      displayOrder: 8,
      price: p(72_000_000, 72_500_000, '+0.7'),
    },
    {
      id: 'demo-bar-100g',
      slug: 'bar-100g',
      nameFa: 'شمش طلا (۱۰۰ گرم)',
      category: 'BAR',
      unit: 'COUNT',
      isActive: true,
      displayOrder: 9,
      price: p(4_500_000_000, 4_450_000_000, '+2.1'),
    },
  ];
}

export function withDemoPrices(list: PriceInstrument[]): PriceInstrument[] {
  const active = list.filter((p) => p.isActive && p.price);
  return active.length > 0 ? active : getDemoPrices();
}
