/**
 * یک slug پایدار برای هر محصول Ana Gold — بدون ادغام چند محصول در یک slug
 */
const TITLE_TO_SLUG: Record<string, string> = {
  'ابشده نقدی فردا': 'abshode-naghdi-farda',
  'ابشده نقدی دوشنبه': 'abshode-naghdi-doshanbe',
  'آبشده نقدی خرد': 'abshode-naghdi-khard',
  'طلای ۱۸ نقدی': 'gold-18-naghdi',
  'طلای ۱۸ عیار': 'gold-18',
  'طلای ۲۴ نقدی': 'gold-24-naghdi',
  'طلای ۲۴ عیار': 'gold-24',
  'تمام سکه': 'coin-tamam',
  'تمام سکه امامی': 'coin-emami',
  'سکه امامی': 'coin-emami',
  'تمام سکه بهار آزادی': 'coin-bahar',
  'سکه بهار آزادی': 'coin-bahar',
  'نیم سکه': 'coin-nim',
  'ربع سکه': 'coin-rob',
  'سکه گرمی': 'coin-gerami',
  'شمش طلا (۱۰۰ گرم)': 'bar-100g',
  'شمش ۱۰۰ گرمی': 'bar-100g',
};

function slugFromId(id: string): string {
  return `ana-${id.replace(/-/g, '').slice(0, 12)}`;
}

/** slug ASCII از عنوان (fallback) */
function slugifyAscii(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function resolveProductSlug(row: Record<string, unknown>): string {
  const title = typeof row.title === 'string' ? row.title.trim() : '';
  if (title && TITLE_TO_SLUG[title]) {
    return TITLE_TO_SLUG[title];
  }

  if (typeof row.id === 'string' && row.id) {
    const fromTitle = title ? slugifyAscii(title) : '';
    if (fromTitle.length >= 3) {
      return fromTitle;
    }
    return slugFromId(row.id);
  }

  if (title) {
    const s = slugifyAscii(title);
    if (s) return s;
  }

  return 'unknown';
}

export function inferCategoryFromTitle(title: string): 'GOLD' | 'COIN' | 'BAR' | 'OTHER' {
  const t = title.trim();
  if (/سکه|سيم/i.test(t)) return 'COIN';
  if (/شمش/i.test(t)) return 'BAR';
  if (/طلا|ابشده|آبشده|عیار/i.test(t)) return 'GOLD';
  return 'OTHER';
}

export function inferUnitFromCategory(
  category: 'GOLD' | 'COIN' | 'BAR' | 'OTHER',
): 'GRAM' | 'COUNT' {
  return category === 'GOLD' ? 'GRAM' : 'COUNT';
}
