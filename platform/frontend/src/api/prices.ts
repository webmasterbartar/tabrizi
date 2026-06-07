import { apiFetch } from './http';
import { ensureArray } from '../lib/ensureArray';
import type { Announcement, PriceInstrument } from './types';

export async function fetchPrices(): Promise<PriceInstrument[]> {
  const raw = await apiFetch<unknown>('/prices', { skipAuth: true });
  return ensureArray<PriceInstrument>(raw).filter(
    (p) => p.isActive && p.price,
  );
}

export async function fetchAnnouncements(limit = 5): Promise<Announcement[]> {
  const raw = await apiFetch<unknown>(`/announcements/active?limit=${limit}`, {
    skipAuth: true,
  });
  return ensureArray<Announcement>(raw);
}
