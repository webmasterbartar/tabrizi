import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchPrices, type PriceInstrument } from '../api';
import { PriceDetailModal } from '../components/home/PriceDetailModal';
import { PriceProductCard } from '../components/prices/PriceProductCard';
import { usePricePolling } from '../hooks/usePricePolling';
import { configFromPriceRow, useStartQuickOrder } from '../hooks/useStartQuickOrder';
import { unitLabelFa, type HomePriceRow, toHomePriceRow } from '../lib/goldPrice';

type CategoryFilter = 'all' | 'gold' | 'coin' | 'bar';

const CATEGORY_TABS: { id: CategoryFilter; label: string; icon: string; filled?: boolean }[] = [
  { id: 'all', label: 'همه', icon: 'apps', filled: true },
  { id: 'gold', label: 'طلا', icon: 'workspace_premium', filled: true },
  { id: 'coin', label: 'سکه', icon: 'paid' },
  { id: 'bar', label: 'شمش', icon: 'bar_chart' },
];

const SECTIONS: {
  key: CategoryFilter | 'other';
  title: string;
  categories: string[];
  icon?: string;
}[] = [
  { key: 'gold', title: 'طلا', categories: ['GOLD'] },
  { key: 'coin', title: 'سکه', categories: ['COIN'] },
  { key: 'bar', title: 'شمش', categories: ['BAR'] },
  { key: 'other', title: 'سایر محصولات', categories: ['OTHER'], icon: 'inventory_2' },
];

function categoryKey(cat: string): CategoryFilter | 'other' {
  const c = cat.toUpperCase();
  if (c === 'GOLD') return 'gold';
  if (c === 'COIN') return 'coin';
  if (c === 'BAR') return 'bar';
  return 'other';
}

function unitHint(inst: PriceInstrument): string {
  return inst.unit === 'COUNT' ? 'قطعه' : unitLabelFa(inst.unit, inst.slug);
}

function formatClock(d: Date): string {
  return d.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m.toLocaleString('fa-IR', { minimumIntegerDigits: 2 })}:${s.toLocaleString('fa-IR', { minimumIntegerDigits: 2 })}`;
}

export function PricesPage() {
  const startQuickOrder = useStartQuickOrder();

  const [prices, setPrices] = useState<PriceInstrument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [search, setSearch] = useState('');
  const [clock, setClock] = useState('--:--:--');
  const [countdown, setCountdown] = useState(45);

  const [detailRow, setDetailRow] = useState<HomePriceRow | null>(null);
  const [detailMode, setDetailMode] = useState<'buy' | 'sell' | null>(null);

  const loadPrices = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const list = (await fetchPrices()).filter((p) => p.isActive);
      setPrices(list);
      setError('');
      setCountdown(45);
    } catch {
      setError('بارگذاری قیمت‌ها ناموفق بود');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadPrices();
  }, [loadPrices]);

  usePricePolling(() => loadPrices(true), 15_000);

  useEffect(() => {
    const tick = () => setClock(formatClock(new Date()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          void loadPrices(true);
          return 45;
        }
        return c - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [loadPrices]);

  const rows = useMemo(
    () =>
      prices
        .map(toHomePriceRow)
        .filter((r): r is HomePriceRow => r !== null)
        .sort((a, b) => (a.instrument.displayOrder ?? 0) - (b.instrument.displayOrder ?? 0)),
    [prices],
  );

  const normalizedSearch = search.replace(/\s+/g, ' ').trim();

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const key = categoryKey(row.instrument.category);
      if (categoryFilter !== 'all' && key !== categoryFilter) return false;
      if (normalizedSearch && !row.instrument.nameFa.includes(normalizedSearch)) return false;
      return true;
    });
  }, [rows, categoryFilter, normalizedSearch]);

  const sectionsToShow = useMemo(() => {
    return SECTIONS.map((section) => {
      const items = filteredRows.filter((row) => {
        const key = categoryKey(row.instrument.category);
        return section.key === 'other' ? key === 'other' : key === section.key;
      });
      return { ...section, items };
    }).filter((section) => {
      if (categoryFilter !== 'all' && section.key !== categoryFilter) return false;
      return section.items.length > 0;
    });
  }, [filteredRows, categoryFilter]);

  const showEmpty = !loading && !error && filteredRows.length === 0;

  const openDetail = (row: HomePriceRow, mode: 'buy' | 'sell' | null) => {
    setDetailRow(row);
    setDetailMode(mode);
  };

  const closeDetail = () => {
    setDetailRow(null);
    setDetailMode(null);
  };

  const handleTrade = (side: 'BUY' | 'SELL') => {
    if (!detailRow) return;
    closeDetail();
    startQuickOrder(configFromPriceRow(detailRow, side));
  };

  return (
    <>
      <main className="qeimat-page max-w-lg md:max-w-6xl mx-auto px-4 md:px-0 pt-4 md:pt-8 space-y-6">
        <section className="mt-4">
          <h1 className="qeimat-page-title">قیمت لحظه‌ای بازار طلا</h1>
          <div className="qeimat-live-bar">
            <div className="qeimat-live-left">
              <div className="qeimat-live-dot-wrap">
                <span className="qeimat-live-dot-ping" />
                <span className="qeimat-live-dot" />
              </div>
              <span className="qeimat-live-label">زنده</span>
              <span className="qeimat-live-clock" aria-live="polite">
                {clock}
              </span>
            </div>
            <div className="qeimat-live-right">
              <span className="qeimat-live-countdown" aria-live="polite">
                {formatCountdown(countdown)}
              </span>
              <button
                type="button"
                className={`qeimat-refresh-btn ${refreshing ? 'is-spinning' : ''}`}
                aria-label="به‌روزرسانی قیمت‌ها"
                onClick={() => void loadPrices(true)}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '1.25rem' }}>
                  refresh
                </span>
              </button>
            </div>
          </div>
        </section>

        <section className="qeimat-category-tabs hide-scroll" aria-label="فیلتر دسته">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`qeimat-category-tab ${categoryFilter === tab.id ? 'active' : ''}`}
              aria-pressed={categoryFilter === tab.id}
              onClick={() => setCategoryFilter(tab.id)}
            >
              <span className={`material-symbols-outlined text-[18px] ${tab.filled ? 'icon-fill' : ''}`}>
                {tab.icon}
              </span>
              {tab.label}
            </button>
          ))}
        </section>

        <section>
          <div className="qeimat-search-wrap">
            <span className="qeimat-search-icon">
              <span className="material-symbols-outlined">search</span>
            </span>
            <input
              type="search"
              className="qeimat-search-input"
              placeholder="جستجوی محصول..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoComplete="off"
            />
          </div>
        </section>

        {loading && <p className="qeimat-loading">در حال بارگذاری قیمت‌ها…</p>}
        {error && <p className="qeimat-error">{error}</p>}

        {!loading && !error && (
          <section className="space-y-6">
            {sectionsToShow.map((section) => (
              <div key={section.key} data-product-category={section.key}>
                <h2 className="qeimat-section-title">
                  {section.icon && (
                    <span className="material-symbols-outlined text-[20px]" style={{ color: 'var(--primary)' }}>
                      {section.icon}
                    </span>
                  )}
                  {section.title}
                </h2>
                <div className="qeimat-products-grid">
                  {section.items.map((row) => (
                    <PriceProductCard
                      key={row.instrument.slug}
                      row={row}
                      unitHint={unitHint(row.instrument)}
                      onOpenChart={(mode) => openDetail(row, mode ?? null)}
                    />
                  ))}
                </div>
              </div>
            ))}

            {showEmpty && (
              <div className="qeimat-empty-search">
                <span className="material-symbols-outlined">search_off</span>
                <p className="qeimat-empty-title">محصولی پیدا نشد</p>
                <p className="qeimat-empty-desc">عبارت جستجو را کوتاه‌تر یا متفاوت وارد کنید.</p>
              </div>
            )}
          </section>
        )}
      </main>

      <PriceDetailModal
        row={detailRow}
        mode={detailMode}
        onClose={closeDetail}
        onTrade={handleTrade}
      />
    </>
  );
}
