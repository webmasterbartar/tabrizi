import type { HomePriceRow } from '../../lib/goldPrice';
import { formatChangePercent } from '../../lib/priceChange';
import { MiniPriceChart } from './MiniPriceChart';

type Props = {
  row: HomePriceRow;
  unitHint: string;
  onOpenChart: (mode?: 'buy' | 'sell' | null) => void;
};

export function PriceProductCard({ row, unitHint, onOpenChart }: Props) {
  const change = formatChangePercent(row.instrument.price?.changePercent);

  return (
    <div className="qeimat-product-card price-product-card">
      <div className="qeimat-card-head">
        <div>
          <h3 className="qeimat-card-title">{row.instrument.nameFa}</h3>
          <p className="qeimat-card-unit">{unitHint}</p>
        </div>
        <div className="qeimat-mini-chart-wrap qeimat-mini-chart-wrap--compact md:hidden">
          <MiniPriceChart series={row.meta.series} compact />
        </div>
      </div>

      <div className="qeimat-mini-chart-wrap qeimat-mini-chart-wrap--wide hidden md:block">
        <MiniPriceChart series={row.meta.series} />
      </div>

      <div className="qeimat-card-prices">
        <div className="qeimat-card-price-cells">
          <div
            className="qeimat-price-cell price-cell-buy"
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onOpenChart('buy');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenChart('buy');
              }
            }}
          >
            <p className="qeimat-price-label">خرید</p>
            <p className="qeimat-price-value qeimat-price-value--buy">{row.buyFa}</p>
          </div>
          <div
            className="qeimat-price-cell price-cell-sell"
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onOpenChart('sell');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenChart('sell');
              }
            }}
          >
            <p className="qeimat-price-label">فروش</p>
            <p className="qeimat-price-value qeimat-price-value--sell">{row.sellFa}</p>
          </div>
        </div>

        {change ? (
          <span className={`qeimat-change-pill ${change.up ? 'is-up' : 'is-down'}`}>
            <span className="material-symbols-outlined icon-fill qeimat-change-icon">
              {change.up ? 'arrow_drop_up' : 'arrow_drop_down'}
            </span>
            {change.text}
          </span>
        ) : (
          <span className="qeimat-change-pill is-neutral">—</span>
        )}
      </div>

      <div className="qeimat-card-chart-btn-wrap md:hidden">
        <button type="button" className="qeimat-chart-btn" onClick={() => onOpenChart(null)}>
          <span className="material-symbols-outlined">show_chart</span>
          مشاهده نمودار
        </button>
      </div>
    </div>
  );
}
