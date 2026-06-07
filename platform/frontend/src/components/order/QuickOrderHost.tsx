import { useEffect, useState } from 'react';
import { fetchPrices, type PriceInstrument } from '../../api';
import { QuickOrderModal } from './QuickOrderModal';
import { useQuickOrder } from '../../contexts/QuickOrderContext';

export function QuickOrderHost() {
  const { open, config, closeQuickOrder } = useQuickOrder();
  const [prices, setPrices] = useState<PriceInstrument[]>([]);

  useEffect(() => {
    void fetchPrices()
      .then((list) => setPrices(Array.isArray(list) ? list : []))
      .catch(() => setPrices([]));
  }, []);

  useEffect(() => {
    if (!open) return;
    void fetchPrices()
      .then((list) => setPrices(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, [open]);

  return (
    <QuickOrderModal
      open={open}
      config={config}
      prices={prices}
      onClose={closeQuickOrder}
    />
  );
}
