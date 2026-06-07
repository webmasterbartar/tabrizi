import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { isLoggedIn } from '../api';
import { useAuth } from '../contexts/AuthContext';
import {
  useQuickOrder,
  type QuickOrderOpenConfig,
  type QuickOrderSide,
} from '../contexts/QuickOrderContext';
import type { HomePriceRow } from '../lib/goldPrice';

const DEFAULT_ORDER: QuickOrderOpenConfig = {
  side: 'BUY',
  slug: 'gold-18',
  product: 'طلای ۱۸ عیار',
  unit: '۱ گرم',
  grams: 1,
};

/** شروع سفارش سریع — ورود، ذخیره intent، باز کردن مودال */
export function useStartQuickOrder() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { openQuickOrder } = useQuickOrder();

  return useCallback(
    (config: QuickOrderOpenConfig) => {
      const payload: QuickOrderOpenConfig = {
        ...DEFAULT_ORDER,
        ...config,
        grams: config.grams ?? 1,
        lockProduct: config.lockProduct === true,
      };

      if (!user || !isLoggedIn()) {
        sessionStorage.setItem('tabrizi_pending_order', JSON.stringify(payload));
        navigate(`/login?next=${encodeURIComponent(window.location.pathname || '/')}`);
        return;
      }

      openQuickOrder(payload);
    },
    [user, navigate, openQuickOrder],
  );
}

export function configFromPriceRow(row: HomePriceRow, side: QuickOrderSide): QuickOrderOpenConfig {
  return {
    side,
    slug: row.instrument.slug,
    product: row.instrument.nameFa,
    unit: row.unitLabel,
    price: side === 'BUY' ? row.buyNum : row.sellNum,
    grams: 1,
    lockProduct: true,
  };
}

export function defaultQuickOrderConfig(side: QuickOrderSide): QuickOrderOpenConfig {
  return { ...DEFAULT_ORDER, side, lockProduct: false };
}
