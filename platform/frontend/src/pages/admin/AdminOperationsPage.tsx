import { useCallback, useEffect, useState } from 'react';
import {
  adminConfirmConvert,
  adminConfirmDeposit,
  adminConfirmWithdrawal,
  adminListBankAccounts,
  adminVerifyBankAccount,
  adminListConverts,
  adminListDeposits,
  adminListTransfers,
  adminListWithdrawals,
  adminOpsStats,
  adminRejectConvert,
  adminRejectDeposit,
  adminRejectWithdrawal,
  adminSetTransferStatus,
  ApiError,
} from '../../api';
import { PageHeader } from '../../components/layout/PageShell';
import { Alert } from '../../components/Modal';
import { formatDate, formatGram, formatRial } from '../../lib/format';

type Tab = 'deposits' | 'withdrawals' | 'converts' | 'transfers' | 'banks';

export function AdminOperationsPage() {
  const [tab, setTab] = useState<Tab>('deposits');
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [needsAction, setNeedsAction] = useState(0);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const stats = await adminOpsStats();
      setNeedsAction(stats.needsAction);
      let rows: Array<Record<string, unknown>> = [];
      if (tab === 'deposits') rows = await adminListDeposits('PENDING');
      if (tab === 'withdrawals') rows = await adminListWithdrawals('PENDING');
      if (tab === 'converts') rows = await adminListConverts('PENDING');
      if (tab === 'transfers') rows = await adminListTransfers('PENDING');
      if (tab === 'banks') rows = await adminListBankAccounts('PENDING');
      setItems(rows);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا در بارگذاری');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(fn: () => Promise<unknown>, success: string) {
    setErr('');
    try {
      await fn();
      setMsg(success);
      await load();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'عملیات ناموفق');
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'deposits', label: 'واریز' },
    { id: 'withdrawals', label: 'برداشت' },
    { id: 'converts', label: 'تبدیل' },
    { id: 'transfers', label: 'حواله' },
    { id: 'banks', label: 'حساب بانکی' },
  ];

  return (
    <div className="admin-page">
      <PageHeader title="عملیات" subtitle={`${needsAction} مورد نیاز به اقدام`} />
      {msg && <Alert variant="success">{msg}</Alert>}
      {err && <Alert variant="error">{err}</Alert>}

      <div className="segmented admin-tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tab === t.id ? 'active' : ''}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="muted">در حال بارگذاری…</p>
      ) : items.length === 0 ? (
        <p className="muted">موردی در انتظار نیست</p>
      ) : (
        <ul className="stack">
          {items.map((row) => (
            <li key={String(row.id)} className="card admin-op-row">
              <div>
                <strong>
                  {String(row.trackingCode ?? row.id).slice(0, 12)}
                </strong>
                <p className="muted small">
                  {row.user && typeof row.user === 'object' && 'phone' in row.user
                    ? String((row.user as { phone: string }).phone)
                    : row.recipientPhone
                      ? String(row.recipientPhone)
                      : '—'}
                </p>
                <span className="muted small">{formatDate(String(row.createdAt))}</span>
              </div>
              <div className="admin-op-meta">
                {row.iban != null && (
                  <span className="muted small" dir="ltr">
                    {String(row.bankName ?? '')} · {String(row.iban)}
                  </span>
                )}
                {row.amountRial != null && <span>{formatRial(String(row.amountRial))}</span>}
                {row.amountGoldGrams != null && (
                  <span>{formatGram(String(row.amountGoldGrams))}</span>
                )}
                {row.amountGrams != null && <span>{formatGram(String(row.amountGrams))}</span>}
                <div className="admin-op-actions">
                  {tab === 'deposits' && (
                    <>
                      <button type="button" className="btn-primary small-btn" onClick={() => void act(() => adminConfirmDeposit(String(row.id)), 'واریز تأیید شد')}>
                        تأیید
                      </button>
                      <button type="button" className="btn-secondary small-btn" onClick={() => void act(() => adminRejectDeposit(String(row.id)), 'رد شد')}>
                        رد
                      </button>
                    </>
                  )}
                  {tab === 'withdrawals' && (
                    <>
                      <button type="button" className="btn-primary small-btn" onClick={() => void act(() => adminConfirmWithdrawal(String(row.id)), 'برداشت تأیید شد')}>
                        تأیید
                      </button>
                      <button type="button" className="btn-secondary small-btn" onClick={() => void act(() => adminRejectWithdrawal(String(row.id)), 'رد شد')}>
                        رد
                      </button>
                    </>
                  )}
                  {tab === 'converts' && (
                    <>
                      <button type="button" className="btn-primary small-btn" onClick={() => void act(() => adminConfirmConvert(String(row.id)), 'تبدیل تأیید شد')}>
                        تأیید
                      </button>
                      <button type="button" className="btn-secondary small-btn" onClick={() => void act(() => adminRejectConvert(String(row.id)), 'رد شد')}>
                        رد
                      </button>
                    </>
                  )}
                  {tab === 'transfers' && (
                    <>
                      <button type="button" className="btn-primary small-btn" onClick={() => void act(() => adminSetTransferStatus(String(row.id), 'COMPLETED'), 'حواله تکمیل شد')}>
                        تکمیل
                      </button>
                      <button type="button" className="btn-secondary small-btn" onClick={() => void act(() => adminSetTransferStatus(String(row.id), 'CANCELLED'), 'لغو شد')}>
                        لغو
                      </button>
                    </>
                  )}
                  {tab === 'banks' && (
                    <button type="button" className="btn-primary small-btn" onClick={() => void act(() => adminVerifyBankAccount(String(row.id)), 'حساب تأیید شد')}>
                      تأیید حساب
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
