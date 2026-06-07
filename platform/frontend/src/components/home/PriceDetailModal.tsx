import { useEffect, useRef, useState } from 'react';
import type { HomePriceRow } from '../../lib/goldPrice';
import { rialPerGramToMesghal } from '../../lib/goldPrice';
import {
  buildScaledSeries,
  chartSeedFromSlug,
  drawModalPriceChart,
  type ModalChartStats,
} from '../../lib/priceChartCanvas';
import { formatMoneyFa } from '../../lib/formatFa';

type Props = {
  row: HomePriceRow | null;
  mode: 'buy' | 'sell' | null;
  onClose: () => void;
  onTrade: (side: 'BUY' | 'SELL') => void;
};

export function PriceDetailModal({ row, mode, onClose, onTrade }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef(0);
  const [stats, setStats] = useState<ModalChartStats | null>(null);

  useEffect(() => {
    if (!row) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [row]);

  useEffect(() => {
    if (!row || !canvasRef.current || !viewportRef.current) return;

    const seed = chartSeedFromSlug(row.instrument.slug);
    const series = buildScaledSeries(row.buyNum, seed);

    const draw = () => {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = requestAnimationFrame(() => {
        const canvas = canvasRef.current;
        const viewport = viewportRef.current;
        if (!canvas || !viewport) return;
        const result = drawModalPriceChart(canvas, series, viewport);
        setStats(result);
      });
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(viewportRef.current);
    const mo = new MutationObserver(draw);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return () => {
      cancelAnimationFrame(frameRef.current);
      ro.disconnect();
      mo.disconnect();
    };
  }, [row]);

  if (!row) return null;

  const buyOnly = mode === 'buy';
  const sellOnly = mode === 'sell';
  const changeUp = !row.meta.change.startsWith('−');
  const trendColor = stats?.color ?? (changeUp ? '#2DC870' : '#E04040');

  return (
    <div id="price-modal" className="fixed inset-0 z-[80] px-4 md:px-8 flex items-end justify-center">
      <button type="button" className="absolute inset-0 bg-black/55 backdrop-blur-sm" aria-label="بستن" onClick={onClose} />
      <section
        className="relative w-full max-w-lg md:max-w-4xl max-h-[86dvh] overflow-hidden rounded-t-[24px] md:rounded-t-[28px] border shadow-2xl"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex justify-center pt-3 pb-1">
          <span className="w-11 h-1.5 rounded-full" style={{ background: 'var(--surface-high)' }} />
        </div>
        <div className="overflow-y-auto max-h-[84dvh] p-5 md:p-6">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div className="space-y-1">
              <h2 className="text-xl md:text-2xl font-headline font-bold" style={{ color: 'var(--text)' }}>
                {row.instrument.nameFa}
              </h2>
              <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                <span>{row.unitLabel}</span>
                <span className="w-1 h-1 rounded-full" style={{ background: 'var(--text-faint)' }} />
                <span>
                  آخرین معامله: <span className="font-label">{row.timeFa}</span>
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center"
              style={{ background: 'var(--surface-low)', color: 'var(--text)', border: '1px solid var(--border)' }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '1.15rem' }}>
                close
              </span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-5">
            <div
              className="price-modal-quote price-modal-quote--buy rounded-2xl p-4 border"
              style={{ background: 'rgba(26,120,67,.08)', borderColor: 'rgba(26,120,67,.18)' }}
            >
              <p className="price-modal-quote__label">قیمت خرید</p>
              <div className="price-modal-quote__stack">
                <div className="price-modal-quote__line price-modal-quote__line--gram">
                  <span className="price-modal-quote__value font-label">{row.buyFa}</span>
                  <span className="price-modal-quote__unit">{row.isGoldGram ? 'ریال / گرم' : 'ریال'}</span>
                </div>
                {row.isGoldGram && (
                  <div className="price-modal-quote__line price-modal-quote__line--mesghal">
                    <span className="price-modal-quote__value price-modal-quote__value--mesghal font-label">
                      {formatMoneyFa(rialPerGramToMesghal(row.buyNum))}
                    </span>
                    <span className="price-modal-quote__unit">ریال / مثقال</span>
                  </div>
                )}
              </div>
            </div>
            <div
              className="price-modal-quote price-modal-quote--sell rounded-2xl p-4 border"
              style={{ background: 'rgba(170,30,30,.08)', borderColor: 'rgba(170,30,30,.18)' }}
            >
              <p className="price-modal-quote__label">قیمت فروش</p>
              <div className="price-modal-quote__stack">
                <div className="price-modal-quote__line price-modal-quote__line--gram">
                  <span className="price-modal-quote__value font-label">{row.sellFa}</span>
                  <span className="price-modal-quote__unit">{row.isGoldGram ? 'ریال / گرم' : 'ریال'}</span>
                </div>
                {row.isGoldGram && (
                  <div className="price-modal-quote__line price-modal-quote__line--mesghal">
                    <span className="price-modal-quote__value price-modal-quote__value--mesghal font-label">
                      {formatMoneyFa(rialPerGramToMesghal(row.sellNum))}
                    </span>
                    <span className="price-modal-quote__unit">ریال / مثقال</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl p-4 border mb-5" style={{ background: 'var(--surface-low)', borderColor: 'var(--border)' }}>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <span
                  className="w-2 h-2 rounded-full animate-pulse"
                  style={{ background: trendColor }}
                />
                <div className="text-sm font-bold" style={{ color: 'var(--text)' }}>
                  نمودار لحظه‌ای قیمت
                </div>
              </div>
              <div className="text-left">
                <div className="font-label text-base md:text-xl font-bold" style={{ color: 'var(--text)' }}>
                  {stats ? formatMoneyFa(stats.last) : row.buyFa}
                </div>
                <div
                  className="inline-flex items-center justify-end gap-1 mt-1 rounded-full px-2.5 py-1"
                  style={{
                    background: changeUp ? 'rgba(45,200,112,.10)' : 'rgba(217,75,75,.12)',
                    color: trendColor,
                  }}
                >
                  <span className="material-symbols-outlined icon-fill" style={{ fontSize: '1rem' }}>
                    {changeUp ? 'arrow_drop_up' : 'arrow_drop_down'}
                  </span>
                  <span className="text-xs font-label font-bold">{row.meta.change}</span>
                </div>
              </div>
            </div>

            <div
              className="relative h-56 md:h-80 rounded-2xl overflow-hidden border"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <div
                className="absolute inset-x-4 top-3 flex items-center justify-between text-[10px] z-10"
                style={{ color: 'var(--text-muted)' }}
              >
                <span>بازه امروز</span>
                <span>
                  آخرین: <b className="font-label font-semibold">{row.timeFa}</b>
                </span>
              </div>

              <div
                className="absolute right-3 top-10 bottom-8 flex flex-col justify-between text-[10px] font-label z-10"
                style={{ color: 'var(--text-muted)' }}
              >
                <span>{stats ? formatMoneyFa(stats.high) : formatMoneyFa(row.meta.high)}</span>
                <span>{stats ? formatMoneyFa(stats.avg) : formatMoneyFa(row.meta.avg)}</span>
                <span>{stats ? formatMoneyFa(stats.low) : formatMoneyFa(row.meta.low)}</span>
              </div>

              <div ref={viewportRef} className="absolute inset-y-8 left-3 right-20">
                <canvas ref={canvasRef} className="block w-full h-full" />
              </div>

              {stats && (
                <div
                  className="absolute z-20 rounded-lg px-2.5 py-1.5 text-center shadow-lg border pointer-events-none"
                  style={{
                    background: 'var(--surface)',
                    borderColor: stats.color,
                    color: 'var(--text)',
                    left: stats.tooltipLeft,
                    top: stats.tooltipTop,
                  }}
                >
                  <div className="font-label text-xs font-bold leading-none">{formatMoneyFa(stats.last)}</div>
                  <div className="text-[9px] mt-1 leading-none" style={{ color: 'var(--text-muted)' }}>
                    {row.timeFa}
                  </div>
                </div>
              )}

              <div
                className="absolute bottom-2 left-3 right-20 flex justify-between text-[10px] font-label"
                style={{ color: 'var(--text-muted)' }}
              >
                <span>۰۹:۰۰</span>
                <span>۱۲:۰۰</span>
                <span>۱۵:۰۰</span>
                <span>۱۸:۰۰</span>
              </div>
            </div>
          </div>

          <div className={`grid gap-3 ${buyOnly || sellOnly ? 'grid-cols-1' : 'grid-cols-2'}`}>
            {!sellOnly && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTrade('BUY');
                }}
                className="rounded-2xl py-3.5 flex items-center justify-center gap-2 font-bold transition active:scale-[.98]"
                style={{ background: 'rgba(26,120,67,.12)', color: 'var(--buy)', border: '1px solid rgba(26,120,67,.18)' }}
              >
                <span className="material-symbols-outlined">add</span>
                خرید
              </button>
            )}
            {!buyOnly && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTrade('SELL');
                }}
                className="rounded-2xl py-3.5 flex items-center justify-center gap-2 font-bold transition active:scale-[.98]"
                style={{ background: 'rgba(170,30,30,.12)', color: 'var(--sell)', border: '1px solid rgba(170,30,30,.18)' }}
              >
                <span className="material-symbols-outlined">remove</span>
                فروش
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
