import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchAnnouncements,
  fetchOrders,
  fetchPrices,
  fetchWallet,
  isLoggedIn,
  type Order,
  type PriceInstrument,
} from '../api';
import { PriceDetailModal } from '../components/home/PriceDetailModal';
import { PageContainer, PageMain } from '../components/layout/PageShell';
import { useAuth } from '../contexts/AuthContext';
import { useQuickOrder, type QuickOrderOpenConfig } from '../contexts/QuickOrderContext';
import { usePricePolling } from '../hooks/usePricePolling';
import {
  configFromPriceRow,
  defaultQuickOrderConfig,
  useStartQuickOrder,
} from '../hooks/useStartQuickOrder';
import { formatGram } from '../lib/format';
import { formatMoneyFa } from '../lib/formatFa';
import { type HomePriceRow, rialPerGramToMesghal, toHomePriceRow } from '../lib/goldPrice';

function formatUpdatedAt(iso: string | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
}

function orderStats(orders: Order[]) {
  let pending = 0;
  let approved = 0;
  let cancelled = 0;
  for (const o of orders) {
    const s = (o.uiStatus ?? o.status).toLowerCase();
    if (s === 'pending' || s.includes('بررسی')) pending += 1;
    else if (s === 'approved' || s.includes('تایید') || s.includes('completed')) approved += 1;
    else if (s === 'cancelled' || s.includes('cancel') || s.includes('reject') || s.includes('خطا')) cancelled += 1;
  }
  return { pending, approved, cancelled };
}

function GoldPriceCell({
  rial,
  isGoldGram,
  colorVar,
  align,
  onClick,
}: {
  rial: number;
  isGoldGram: boolean;
  colorVar: 'buy' | 'sell';
  align: 'center' | 'left';
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`price-cell-${colorVar} gold-price-cell price-cell-pill ${align === 'center' ? 'mx-auto' : 'mr-auto'}`}
      onClick={onClick}
    >
      <div className="gold-price-gram">{formatMoneyFa(rial)}</div>
      {isGoldGram && (
        <div className="gold-price-mesghal">
          {formatMoneyFa(rialPerGramToMesghal(rial))} <span className="gold-price-unit">/ مثقال</span>
        </div>
      )}
    </button>
  );
}

export function HomePage() {
  const { user } = useAuth();
  const { openQuickOrder } = useQuickOrder();
  const startQuickOrder = useStartQuickOrder();

  const [announcement, setAnnouncement] = useState(
    'بازار امروز با نوسانات جزئی همراه است. لطفاً در ثبت سفارشات دقت فرمایید.',
  );
  const [prices, setPrices] = useState<PriceInstrument[]>([]);
  const [updatedAt, setUpdatedAt] = useState('—');
  const [wallet, setWallet] = useState<{ estimated: string; gold: string; rial: string } | null>(null);
  const [stats, setStats] = useState({ pending: 0, approved: 0, cancelled: 0 });
  const [detailRow, setDetailRow] = useState<HomePriceRow | null>(null);
  const [detailMode, setDetailMode] = useState<'buy' | 'sell' | null>(null);

  const reloadDashboard = useCallback(async () => {
      const [ann, priceList] = await Promise.all([
        fetchAnnouncements(1).catch(() => []),
        fetchPrices().catch(() => []),
      ]);
      if (ann[0]) {
        const text = ann[0].title ? `${ann[0].title} — ${ann[0].body}` : ann[0].body;
        setAnnouncement(text);
      }
      const list = Array.isArray(priceList) ? priceList : [];
      setPrices(list.filter((p) => p.isActive));
    const latest = priceList.find((p) => p.price?.updatedAt)?.price?.updatedAt;
    setUpdatedAt(formatUpdatedAt(latest));

    if (user && isLoggedIn()) {
      try {
        const [w, orders] = await Promise.all([fetchWallet(), fetchOrders()]);
        setWallet({
          estimated: formatMoneyFa(w.estimatedTotalRial),
          gold: formatGram(w.balanceGoldGrams),
          rial: formatMoneyFa(w.balanceRial),
        });
        setStats(orderStats(orders));
      } catch {
        setWallet(null);
      }
    }
  }, [user]);

  useEffect(() => {
    void reloadDashboard();
  }, [reloadDashboard]);

  usePricePolling(reloadDashboard, 15_000);

  useEffect(() => {
    if (!user) return;
    const raw = sessionStorage.getItem('tabrizi_pending_order');
    if (!raw) return;
    sessionStorage.removeItem('tabrizi_pending_order');
    try {
      openQuickOrder(JSON.parse(raw) as QuickOrderOpenConfig);
    } catch {
      /* ignore */
    }
  }, [user, openQuickOrder]);

  const priceRows = useMemo(
    () =>
      prices
        .map(toHomePriceRow)
        .filter((r): r is HomePriceRow => r != null),
    [prices],
  );

  const startOrder = useCallback(
    (row: HomePriceRow, side: 'BUY' | 'SELL') => {
      startQuickOrder(configFromPriceRow(row, side));
    },
    [startQuickOrder],
  );

  const startDefaultOrder = useCallback(
    (side: 'BUY' | 'SELL') => {
      startQuickOrder(defaultQuickOrderConfig(side));
    },
    [startQuickOrder],
  );

  const sidebarGold = wallet?.gold ?? '—';
  const sidebarEstimatedLabel = user
    ? `ارزش تقریبی: ${wallet?.estimated ?? '—'} ریال`
    : 'برای مشاهده وارد شوید';

  return (
    <>
      <PageContainer>
        <PageMain>
          <div
            className="rounded-xl py-2.5 px-4 flex items-center gap-3"
            style={{ backgroundColor: 'var(--ann-bg)', border: '1px solid rgba(201,168,76,.25)' }}
          >
            <span className="w-2 h-2 rounded-full shrink-0 animate-pulse" style={{ backgroundColor: 'var(--ann-border)' }} />
            <p className="announcement-blink text-sm font-medium" style={{ color: 'var(--ann-text)' }}>
              {announcement}
            </p>
          </div>

          <section
            className="rounded-2xl p-5 relative overflow-hidden border"
            style={{
              backgroundColor: 'var(--surface)',
              boxShadow: 'var(--balance-shadow)',
              borderColor: 'var(--balance-border)',
            }}
          >
            <div
              className="absolute -top-10 -right-10 w-28 h-28 rounded-full blur-[40px] pointer-events-none"
              style={{ backgroundColor: 'var(--balance-glow)' }}
            />
            <div className="flex justify-between items-center relative z-10 gap-4">
              <div className="space-y-2.5 min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-base" style={{ color: 'var(--balance-accent)' }}>
                    account_balance_wallet
                  </span>
                  <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                    موجودی کل تخمینی
                  </span>
                </div>
                <div className="space-y-0.5">
                  <p className="text-3xl font-label font-bold tracking-tight leading-none" style={{ color: 'var(--balance-num)' }}>
                    {wallet?.estimated ?? '—'}
                    <span className="text-lg font-body font-normal" style={{ color: 'var(--balance-accent)' }}>
                      {' '}
                      ریال
                    </span>
                  </p>
                  <div
                    className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-label font-semibold"
                    style={{ color: 'var(--balance-num)', opacity: 0.85 }}
                  >
                    <span>طلا: {wallet?.gold ?? '—'}</span>
                    <span>ریال: {wallet?.rial ?? '—'}</span>
                  </div>
                  {!user && (
                    <Link to="/login" className="text-xs font-bold inline-block mt-2" style={{ color: 'var(--primary)' }}>
                      برای مشاهده موجودی وارد شوید
                    </Link>
                  )}
                </div>
              </div>
              <div className="flex items-end gap-[3px] h-12 shrink-0">
                {[0.25, 0.4, 0.3, 0.55, 0.42, 0.8].map((h, i) => (
                  <div
                    key={i}
                    className="w-[5px] rounded-t-sm relative"
                    style={{
                      height: `${h * 100}%`,
                      background: 'var(--balance-accent)',
                      opacity: h === 0.8 ? 0.8 : h * 0.7 + 0.1,
                    }}
                  >
                    {h === 0.8 && (
                      <div
                        className="absolute -top-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full animate-pulse"
                        style={{ background: 'var(--balance-accent)' }}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* ثبت سریع — یک لمس */}
            <div className="grid grid-cols-2 gap-2 mt-5 relative z-10">
              <button
                type="button"
                onClick={() => startDefaultOrder('BUY')}
                className="rounded-xl py-3 px-3 flex items-center justify-center gap-2 font-bold transition active:scale-[.98]"
                style={{
                  background: 'rgba(26,120,67,.12)',
                  color: 'var(--buy)',
                  border: '1px solid rgba(26,120,67,.18)',
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '1.1rem' }}>
                  bolt
                </span>
                خرید سریع
              </button>
              <button
                type="button"
                onClick={() => startDefaultOrder('SELL')}
                className="rounded-xl py-3 px-3 flex items-center justify-center gap-2 font-bold transition active:scale-[.98]"
                style={{
                  background: 'rgba(170,30,30,.12)',
                  color: 'var(--sell)',
                  border: '1px solid rgba(170,30,30,.18)',
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '1.1rem' }}>
                  bolt
                </span>
                فروش سریع
              </button>
            </div>
          </section>

          <section className="prices-section">
            <div className="prices-section-head">
              <h3 className="prices-section-title">آخرین قیمت‌ها</h3>
              <Link to="/prices" className="prices-updated-link">
                <span className="material-symbols-outlined">schedule</span>
                <span>به‌روزرسانی: {updatedAt}</span>
              </Link>
            </div>

            <div className="prices-guide" role="note">
              <div className="prices-guide-icon">
                <span className="material-symbols-outlined">touch_app</span>
              </div>
              <div className="prices-guide-body">
                <p className="prices-guide-title">ثبت سفارش با یک لمس</p>
                <p className="prices-guide-text">
                  روی قیمت{' '}
                  <span className="prices-guide-buy">بخرید</span>
                  {' '}یا{' '}
                  <span className="prices-guide-sell">بفروشید</span>
                  {' '}بزنید — مستقیم وارد ثبت سفارش می‌شوید
                </p>
              </div>
            </div>

            <div className="prices-table">
              <div className="prices-table-head">
                <div className="prices-col-product">محصول</div>
                <div className="prices-col-buy">
                  بخرید
                  <span className="prices-col-unit">گرم / مثقال</span>
                </div>
                <div className="prices-col-sell">
                  بفروشید
                  <span className="prices-col-unit">گرم / مثقال</span>
                </div>
              </div>
              {priceRows.length === 0 ? (
                <div className="prices-table-empty">در حال بارگذاری قیمت‌ها…</div>
              ) : (
                priceRows.map((row, idx) => (
                  <div
                    key={row.instrument.slug}
                    className={`prices-table-row price-row ${idx % 2 === 1 ? 'is-alt' : ''}`}
                  >
                    <button
                      type="button"
                      className="prices-product-name"
                      onClick={() => {
                        setDetailRow(row);
                        setDetailMode(null);
                      }}
                    >
                      {row.instrument.nameFa}
                    </button>
                    <GoldPriceCell
                      rial={row.buyNum}
                      isGoldGram={row.isGoldGram}
                      colorVar="buy"
                      align="center"
                      onClick={() => startOrder(row, 'BUY')}
                    />
                    <GoldPriceCell
                      rial={row.sellNum}
                      isGoldGram={row.isGoldGram}
                      colorVar="sell"
                      align="left"
                      onClick={() => startOrder(row, 'SELL')}
                    />
                  </div>
                ))
              )}
            </div>
          </section>
        </PageMain>

        <aside className="hidden md:block w-80 lg:w-[340px] shrink-0 sticky top-24">
          <div
            className="rounded-2xl overflow-hidden"
            style={{
              backgroundColor: 'var(--surface)',
              border: '1px solid var(--border)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <div className="p-5 border-b" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold mb-1" style={{ color: 'var(--primary)' }}>
                    <span className="material-symbols-outlined icon-fill" style={{ fontSize: '1.05rem' }}>
                      account_balance_wallet
                    </span>
                    پنل سریع حساب
                  </div>
                  <div className="text-xl font-black font-label" style={{ color: 'var(--text)' }}>
                    {sidebarGold}
                  </div>
                  <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                    {sidebarEstimatedLabel}
                  </div>
                </div>
                <Link
                  to={user ? '/wallet' : '/login?next=/wallet'}
                  className="w-10 h-10 rounded-2xl flex items-center justify-center transition active:scale-95"
                  style={{
                    background: 'var(--surface-low)',
                    color: 'var(--primary)',
                    border: '1px solid var(--border)',
                  }}
                  aria-label="مشاهده کیف پول"
                >
                  <span className="material-symbols-outlined">chevron_left</span>
                </Link>
              </div>
            </div>

            <div className="p-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => startDefaultOrder('BUY')}
                className="rounded-xl py-3 px-3 flex items-center justify-center gap-2 font-bold transition active:scale-[.98]"
                style={{
                  background: 'rgba(26,120,67,.12)',
                  color: 'var(--buy)',
                  border: '1px solid rgba(26,120,67,.18)',
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '1.1rem' }}>
                  add
                </span>
                خرید
              </button>
              <button
                type="button"
                onClick={() => startDefaultOrder('SELL')}
                className="rounded-xl py-3 px-3 flex items-center justify-center gap-2 font-bold transition active:scale-[.98]"
                style={{
                  background: 'rgba(170,30,30,.12)',
                  color: 'var(--sell)',
                  border: '1px solid rgba(170,30,30,.18)',
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '1.1rem' }}>
                  remove
                </span>
                فروش
              </button>
            </div>

            <div className="px-4 pb-4">
              <div className="rounded-2xl p-4 space-y-3" style={{ background: 'var(--surface-low)', border: '1px solid var(--border)' }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                    درخواست‌های فعال
                  </span>
                  <Link to="/orders" className="text-xs font-bold" style={{ color: 'var(--primary)' }}>
                    مشاهده
                  </Link>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl p-2 text-center" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
                    <div className="font-black" style={{ color: 'var(--text)' }}>
                      {stats.pending}
                    </div>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      بررسی
                    </div>
                  </div>
                  <div className="rounded-xl p-2 text-center" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
                    <div className="font-black" style={{ color: 'var(--buy)' }}>
                      {stats.approved}
                    </div>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      تایید
                    </div>
                  </div>
                  <div className="rounded-xl p-2 text-center" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
                    <div className="font-black" style={{ color: 'var(--sell)' }}>
                      {stats.cancelled}
                    </div>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      خطا
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <nav className="px-4 pb-4 space-y-2">
              {[
                { to: '/prices', icon: 'monitoring', label: 'قیمت‌های لحظه‌ای' },
                { to: '/wallet', icon: 'account_balance_wallet', label: 'مدیریت دارایی' },
                { to: '/orders', icon: 'receipt_long', label: 'پیگیری درخواست‌ها' },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={user ? item.to : `/login?next=${encodeURIComponent(item.to)}`}
                  className="flex items-center justify-between rounded-xl px-4 py-3 transition active:scale-[.99]"
                  style={{
                    background: 'var(--surface-low)',
                    color: 'var(--text)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <span className="flex items-center gap-2 text-sm font-bold">
                    <span className="material-symbols-outlined" style={{ fontSize: '1.1rem', color: 'var(--primary)' }}>
                      {item.icon}
                    </span>
                    {item.label}
                  </span>
                  <span className="material-symbols-outlined" style={{ fontSize: '1rem', color: 'var(--text-muted)' }}>
                    chevron_left
                  </span>
                </Link>
              ))}
            </nav>
          </div>
        </aside>
      </PageContainer>

      <PriceDetailModal
        row={detailRow}
        mode={detailMode}
        onClose={() => {
          setDetailRow(null);
          setDetailMode(null);
        }}
        onTrade={(side) => {
          if (!detailRow) return;
          startOrder(detailRow, side);
        }}
      />
    </>
  );
}
