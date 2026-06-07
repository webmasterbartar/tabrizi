import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type QuickOrderSide = 'BUY' | 'SELL';

export type QuickOrderOpenConfig = {
  side: QuickOrderSide;
  slug?: string;
  product?: string;
  unit?: string;
  price?: string | number;
  grams?: number;
  /** وقتی از جدول قیمت باز شده — بدون dropdown محصول */
  lockProduct?: boolean;
};

type QuickOrderContextValue = {
  open: boolean;
  config: QuickOrderOpenConfig | null;
  openQuickOrder: (config: QuickOrderOpenConfig) => void;
  closeQuickOrder: () => void;
};

const QuickOrderContext = createContext<QuickOrderContextValue | null>(null);

export function QuickOrderProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [config, setConfig] = useState<QuickOrderOpenConfig | null>(null);

  const openQuickOrder = useCallback((next: QuickOrderOpenConfig) => {
    setConfig(next);
    setOpen(true);
  }, []);

  const closeQuickOrder = useCallback(() => {
    setOpen(false);
  }, []);

  const value = useMemo(
    () => ({ open, config, openQuickOrder, closeQuickOrder }),
    [open, config, openQuickOrder, closeQuickOrder],
  );

  return <QuickOrderContext.Provider value={value}>{children}</QuickOrderContext.Provider>;
}

export function useQuickOrder() {
  const ctx = useContext(QuickOrderContext);
  if (!ctx) throw new Error('useQuickOrder must be used within QuickOrderProvider');
  return ctx;
}
