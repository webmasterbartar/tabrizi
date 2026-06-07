import { apiFetch } from './http';
import type { GoldTransfer } from './types';

export async function fetchTransfers(limit = 30): Promise<GoldTransfer[]> {
  return apiFetch(`/transfers?limit=${limit}`);
}

export async function createTransfer(body: {
  recipientPhone: string;
  recipientNationalCode: string;
  recipientFullName: string;
  amountGrams: string;
  feeGrams?: string;
  note?: string;
  productNameFa?: string;
}) {
  return apiFetch('/transfers', { method: 'POST', body });
}
