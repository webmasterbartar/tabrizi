import { apiFetch } from './http';

function adminFetch<T>(path: string, options: { method?: string; body?: unknown } = {}) {
  return apiFetch<T>(`/admin${path.startsWith('/') ? path : `/${path}`}`, options);
}

export type AdminDashboardStats = {
  usersTotal: number;
  usersActive: number;
  admins?: number;
  ordersPending: number;
  ordersToday: number;
  walletsCount?: number;
  totalBalanceRial: string;
  totalBalanceGoldGrams: string;
  announcementsActive: number;
  transfersPending: number;
  depositsPending: number;
  withdrawalsPending: number;
  operationsNeedsAction: number;
};

export type OpsStats = {
  needsAction: number;
  ordersPendingReview: number;
  transfersPending: number;
  depositsPending: number;
  withdrawalsPending: number;
  convertsPending: number;
};

export function adminDashboardStats() {
  return adminFetch<AdminDashboardStats>('/dashboard/stats');
}

export function adminOpsStats() {
  return adminFetch<OpsStats>('/operations/stats');
}

export function adminListDeposits(status?: string) {
  const q = status ? `?status=${status}` : '';
  return adminFetch<Array<Record<string, unknown>>>(`/operations/deposits${q}`);
}

export function adminConfirmDeposit(id: string) {
  return adminFetch(`/operations/deposits/${id}/confirm`, { method: 'PATCH' });
}

export function adminRejectDeposit(id: string, reason?: string) {
  return adminFetch(`/operations/deposits/${id}/reject`, {
    method: 'PATCH',
    body: reason ? { reason } : {},
  });
}

export function adminListWithdrawals(status?: string) {
  const q = status ? `?status=${status}` : '';
  return adminFetch<Array<Record<string, unknown>>>(`/operations/withdrawals${q}`);
}

export function adminConfirmWithdrawal(id: string) {
  return adminFetch(`/operations/withdrawals/${id}/confirm`, { method: 'PATCH' });
}

export function adminRejectWithdrawal(id: string) {
  return adminFetch(`/operations/withdrawals/${id}/reject`, { method: 'PATCH' });
}

export function adminListConverts(status?: string) {
  const q = status ? `?status=${status}` : '';
  return adminFetch<Array<Record<string, unknown>>>(`/operations/converts${q}`);
}

export function adminConfirmConvert(id: string) {
  return adminFetch(`/operations/converts/${id}/confirm`, { method: 'PATCH' });
}

export function adminRejectConvert(id: string) {
  return adminFetch(`/operations/converts/${id}/reject`, { method: 'PATCH' });
}

export function adminListTransfers(status?: string) {
  const q = status ? `?status=${status}` : '';
  return adminFetch<Array<Record<string, unknown>>>(`/operations/transfers${q}`);
}

export function adminSetTransferStatus(id: string, status: string) {
  return adminFetch(`/operations/transfers/${id}/status`, {
    method: 'PATCH',
    body: { status },
  });
}

export function adminVerifyBankAccount(id: string) {
  return adminFetch(`/operations/bank-accounts/${id}/verify`, { method: 'PATCH' });
}

export function adminListBankAccounts(status = 'PENDING') {
  const q = status ? `?status=${status}` : '';
  return adminFetch<Array<Record<string, unknown>>>(`/operations/bank-accounts${q}`);
}

export function adminListOrders(params?: Record<string, string | boolean>) {
  const q = new URLSearchParams();
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') q.set(k, String(v));
    }
  }
  const suffix = q.toString() ? `?${q}` : '';
  return adminFetch<Array<Record<string, unknown>>>(`/orders${suffix}`);
}

export function adminOrderAction(id: string, action: string, body?: unknown) {
  return adminFetch(`/orders/${id}/${action}`, { method: 'POST', body });
}

export function adminListUsers(search?: string, limit = 50) {
  const q = new URLSearchParams();
  if (search) q.set('search', search);
  q.set('limit', String(limit));
  return adminFetch<Array<Record<string, unknown>>>(`/users?${q}`);
}

export type AdminCreateUserPayload = {
  phone: string;
  fullName?: string;
  username?: string;
  email?: string;
  role?: 'USER' | 'ADMIN';
  isActive?: boolean;
};

export function adminCreateUser(body: AdminCreateUserPayload) {
  return adminFetch<Record<string, unknown>>('/users', { method: 'POST', body });
}

export function adminUpdateUser(id: string, body: Record<string, unknown>) {
  return adminFetch(`/users/${id}`, { method: 'PATCH', body });
}

export function adminDepositUser(id: string, amountRial: string, description?: string) {
  return adminFetch(`/users/${id}/wallet/deposit`, {
    method: 'POST',
    body: { amountRial, description },
  });
}

export type AdminInstrument = {
  id: string;
  slug: string;
  nameFa: string;
  category: string;
  unit: string;
  isActive: boolean;
  displayOrder: number;
  price: {
    buy: string;
    sell: string;
    changePercent: string | null;
    updatedAt: string;
  } | null;
};

export function adminListInstruments() {
  return adminFetch<AdminInstrument[]>('/instruments');
}

export function adminSetInstrumentPrice(
  id: string,
  body: { buyPrice: string; sellPrice: string; changePercent?: string },
) {
  return adminFetch(`/instruments/${id}/price`, { method: 'POST', body });
}

export type CreateInstrumentPayload = {
  slug: string;
  nameFa: string;
  category: 'GOLD' | 'COIN' | 'BAR' | 'OTHER';
  unit: 'GRAM' | 'COUNT';
  displayOrder?: number;
  isActive?: boolean;
  buyPrice?: string;
  sellPrice?: string;
};

export function adminCreateInstrument(body: CreateInstrumentPayload) {
  return adminFetch<{ id: string; slug: string }>('/instruments', {
    method: 'POST',
    body,
  });
}

export type UpdateInstrumentPayload = {
  nameFa?: string;
  category?: 'GOLD' | 'COIN' | 'BAR' | 'OTHER';
  unit?: 'GRAM' | 'COUNT';
  displayOrder?: number;
  isActive?: boolean;
};

export function adminUpdateInstrument(id: string, body: UpdateInstrumentPayload) {
  return adminFetch<{ id: string; isActive: boolean }>(`/instruments/${id}`, {
    method: 'PATCH',
    body,
  });
}

export type PriceSyncStatus = {
  configured: boolean;
  apiUrl: string;
  fetchIntervalMs: number;
  lastSyncAt: string | null;
  lastExternalAt: string | null;
  lastUpdatedCount: number;
  lastError: string | null;
  productCount: number;
  products: Array<{
    externalSlug: string;
    instrumentSlug: string;
    buy_price: number;
    sell_price: number;
    updated_at?: string;
    title?: string;
    mapped: boolean;
  }>;
};

export function adminPriceSyncStatus() {
  return adminFetch<PriceSyncStatus>('/prices/sync');
}

export function adminTriggerPriceSync() {
  return adminFetch<{ ok: boolean; updated: number; status: PriceSyncStatus }>(
    '/prices/sync',
    { method: 'POST' },
  );
}

export function adminListAnnouncements() {
  return adminFetch<Array<Record<string, unknown>>>('/announcements');
}

export function adminCreateAnnouncement(body: {
  title: string;
  body: string;
  isActive?: boolean;
  priority?: number;
}) {
  return adminFetch('/announcements', { method: 'POST', body });
}

export function adminUpdateAnnouncement(id: string, body: Record<string, unknown>) {
  return adminFetch(`/announcements/${id}`, { method: 'PATCH', body });
}

export function adminDeleteAnnouncement(id: string) {
  return adminFetch(`/announcements/${id}`, { method: 'DELETE' });
}
