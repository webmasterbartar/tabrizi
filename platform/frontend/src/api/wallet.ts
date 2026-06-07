import { apiFetch } from './http';
import type {
  BankAccount,
  DepositRequest,
  LedgerEntry,
  ReceivingAccount,
  WalletSummary,
} from './types';

export async function fetchWallet(): Promise<WalletSummary> {
  return apiFetch('/wallet');
}

function asLedgerList(payload: unknown): LedgerEntry[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') {
    const row = payload as Record<string, unknown>;
    for (const key of ['items', 'transactions', 'data'] as const) {
      if (Array.isArray(row[key])) return row[key] as LedgerEntry[];
    }
  }
  return [];
}

export async function fetchWalletTransactions(limit = 30): Promise<LedgerEntry[]> {
  const payload = await apiFetch<unknown>(`/wallet/transactions?limit=${limit}`);
  return asLedgerList(payload);
}

export async function fetchReceivingAccounts(): Promise<ReceivingAccount[]> {
  return apiFetch('/platform/receiving-accounts', { skipAuth: true });
}

export async function createDeposit(payload: {
  amountRial: string;
  receiptFileId?: string;
  platformReceivingAccountId?: string;
}) {
  return apiFetch<DepositRequest>('/wallet/deposit', {
    method: 'POST',
    body: payload,
  });
}

export async function fetchMyDeposits(limit = 20): Promise<DepositRequest[]> {
  return apiFetch(`/wallet/deposits?limit=${limit}`);
}

export async function createWithdrawal(payload: {
  amountRial: string;
  bankAccountId: string;
}) {
  return apiFetch('/wallet/withdraw', { method: 'POST', body: payload });
}

export async function walletConvert(payload: {
  direction: 'RIAL_TO_GOLD' | 'GOLD_TO_RIAL';
  amountRial?: string;
  amountGoldGrams?: string;
}) {
  return apiFetch('/wallet/convert', { method: 'POST', body: payload });
}

export async function fetchBankAccounts(): Promise<BankAccount[]> {
  return apiFetch('/wallet/bank-accounts');
}

export async function addBankAccount(body: { bankName: string; iban: string }) {
  return apiFetch<BankAccount>('/wallet/bank-accounts', {
    method: 'POST',
    body,
  });
}

/** فقط در حالت WALLET_TEST_MODE روی backend */
export async function depositTestRial(amountRial: string) {
  return apiFetch<WalletSummary>('/wallet/deposit-test', {
    method: 'POST',
    body: { amountRial },
  });
}
