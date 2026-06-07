import { apiFetch } from './http';
import { ensureArray } from '../lib/ensureArray';
import type { Order } from './types';

export async function fetchOrders(): Promise<Order[]> {
  const raw = await apiFetch<unknown>('/orders');
  return ensureArray<Order>(raw);
}

export async function createOrder(payload: {
  side: 'BUY' | 'SELL';
  productNameFa?: string;
  instrumentSlug?: string;
  quantity: string;
  paymentMethod?: string;
  receiptFileId?: string;
}) {
  return apiFetch<Order>('/orders', { method: 'POST', body: payload });
}
