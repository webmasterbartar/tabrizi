import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ApiError,
  createDeposit,
  createWithdrawal,
  depositTestRial,
  fetchBankAccounts,
  fetchReceivingAccounts,
  fetchWallet,
  fetchWalletTransactions,
  uploadFile,
  walletConvert,
  type BankAccount,
  type LedgerEntry,
  type ReceivingAccount,
  type WalletSummary,
} from '../api';
import { PageContainer, PageHeader, PageMain } from '../components/layout/PageShell';
import { Alert, Modal } from '../components/Modal';
import { formatDate, formatGram, formatRial, parseAmount } from '../lib/format';
import { labelLedgerType } from '../lib/labels';

type ModalKind = 'deposit' | 'withdraw' | 'convert' | null;

export function WalletPage() {
  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [transactions, setTransactions] = useState<LedgerEntry[]>([]);
  const [banks, setBanks] = useState<BankAccount[]>([]);
  const [receiving, setReceiving] = useState<ReceivingAccount | null>(null);
  const [modal, setModal] = useState<ModalKind>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [depositAmount, setDepositAmount] = useState('');
  const [depositFile, setDepositFile] = useState<File | null>(null);

  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawBankId, setWithdrawBankId] = useState('');

  const [convertDirection, setConvertDirection] = useState<'RIAL_TO_GOLD' | 'GOLD_TO_RIAL'>(
    'RIAL_TO_GOLD',
  );
  const [convertAmount, setConvertAmount] = useState('');

  const reload = useCallback(async () => {
    const [w, tx, ba, ra] = await Promise.all([
      fetchWallet(),
      fetchWalletTransactions(25),
      fetchBankAccounts(),
      fetchReceivingAccounts(),
    ]);
    setSummary(w);
    setTransactions(tx);
    setBanks(ba);
    setReceiving(ra[0] ?? null);
    if (ba.length && !withdrawBankId) {
      const verified = ba.find((b) => b.status === 'VERIFIED');
      if (verified) setWithdrawBankId(verified.id);
    }
  }, [withdrawBankId]);

  useEffect(() => {
    void (async () => {
      try {
        await reload();
      } catch {
        setError('بارگذاری کیف پول ناموفق بود');
      } finally {
        setLoading(false);
      }
    })();
  }, [reload]);

  async function handleDeposit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      let receiptFileId: string | undefined;
      if (depositFile) {
        const uploaded = await uploadFile('/files/deposit-receipt', depositFile);
        receiptFileId = uploaded.id;
      }
      await createDeposit({
        amountRial: parseAmount(depositAmount),
        receiptFileId,
        platformReceivingAccountId: receiving?.id,
      });
      setSuccess('درخواست واریز ثبت شد. پس از تأیید مدیر، موجودی شارژ می‌شود.');
      setModal(null);
      setDepositAmount('');
      setDepositFile(null);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'خطا در ثبت واریز');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleWithdraw(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await createWithdrawal({
        amountRial: parseAmount(withdrawAmount),
        bankAccountId: withdrawBankId,
      });
      setSuccess('درخواست برداشت ثبت شد.');
      setModal(null);
      setWithdrawAmount('');
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'خطا در ثبت برداشت');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConvert(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const amount = parseAmount(convertAmount);
      await walletConvert(
        convertDirection === 'RIAL_TO_GOLD'
          ? { direction: 'RIAL_TO_GOLD', amountRial: amount }
          : { direction: 'GOLD_TO_RIAL', amountGoldGrams: amount },
      );
      setSuccess(
        convertDirection === 'RIAL_TO_GOLD'
          ? 'تبدیل ریال به طلا انجام شد.'
          : 'درخواست تبدیل طلا به ریال ثبت شد.',
      );
      setModal(null);
      setConvertAmount('');
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'خطا در تبدیل');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="page center">
        <p className="muted">در حال بارگذاری کیف پول…</p>
      </div>
    );
  }

  return (
    <PageContainer>
      <PageMain className="tabrizi-page">
      <PageHeader title="کیف پول" subtitle="موجودی ریالی و طلایی" />

      {success && <Alert variant="success">{success}</Alert>}
      {error && !modal && <Alert variant="error">{error}</Alert>}

      {import.meta.env.DEV && (
        <div className="tabrizi-card" style={{ borderStyle: 'dashed' }}>
          <p className="tabrizi-muted text-sm mb-2">حالت تست — شارژ فوری کیف پول (نیاز به WALLET_TEST_MODE=true)</p>
          <button
            type="button"
            className="tabrizi-btn-ghost"
            onClick={() =>
              void (async () => {
                try {
                  await depositTestRial('500000000');
                  setSuccess('۵۰۰٬۰۰۰٬۰۰۰ ریال تستی واریز شد.');
                  await reload();
                } catch (err) {
                  setError(err instanceof ApiError ? err.message : 'واریز تستی ناموفق');
                }
              })()
            }
          >
            واریز تستی ۵۰۰ میلیون ریال
          </button>
        </div>
      )}

      {summary && (
        <div className="wallet-grid">
          <div className="card stat-card">
            <span className="stat-label">موجودی ریالی</span>
            <span className="stat-value">{formatRial(summary.balanceRial)}</span>
          </div>
          <div className="card stat-card">
            <span className="stat-label">موجودی طلا</span>
            <span className="stat-value">{formatGram(summary.balanceGoldGrams)}</span>
          </div>
          <div className="card stat-card">
            <span className="stat-label">قابل حواله/فروش</span>
            <span className="stat-value">{formatGram(summary.sellableGoldGrams)}</span>
          </div>
          <div className="card stat-card">
            <span className="stat-label">ارزش تقریبی کل</span>
            <span className="stat-value">{formatRial(summary.estimatedTotalRial)}</span>
          </div>
          {Number(summary.reservedGoldGrams) > 0 && (
            <div className="card stat-card muted-card">
              <span className="stat-label">رزرو شده</span>
              <span className="stat-value">{formatGram(summary.reservedGoldGrams)}</span>
            </div>
          )}
        </div>
      )}

      <div className="action-row">
        <button type="button" className="btn-primary" onClick={() => { setError(''); setModal('deposit'); }}>
          واریز
        </button>
        <button type="button" className="btn-secondary" onClick={() => { setError(''); setModal('withdraw'); }}>
          برداشت
        </button>
        <button type="button" className="btn-secondary" onClick={() => { setError(''); setModal('convert'); }}>
          تبدیل
        </button>
        <Link to="/transfers" className="btn-secondary link-btn-inline">
          حواله
        </Link>
      </div>

      <section className="section">
        <h2 className="section-title">تراکنش‌های اخیر</h2>
        {!Array.isArray(transactions) || transactions.length === 0 ? (
          <p className="muted">تراکنشی ثبت نشده</p>
        ) : (
          <ul className="tx-list">
            {transactions.map((tx) => (
              <li key={tx.id} className="card tx-item">
                <div>
                  <strong>{labelLedgerType(tx.type)}</strong>
                  {tx.description && <p className="muted small">{tx.description}</p>}
                  <span className="muted small">{formatDate(tx.createdAt)}</span>
                </div>
                <div className="tx-amounts">
                  {tx.amountRial && <span>{formatRial(tx.amountRial)}</span>}
                  {tx.amountGoldGrams && <span>{formatGram(tx.amountGoldGrams)}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal open={modal === 'deposit'} title="واریز به کیف پول" onClose={() => setModal(null)}>
        {receiving && (
          <Alert variant="info">
            واریز به: {receiving.bankName} — {receiving.ownerName}
            <br />
            کارت: {receiving.cardNumber ?? '—'} | شبا: {receiving.iban}
          </Alert>
        )}
        <form onSubmit={handleDeposit} className="form-stack">
          <label>
            مبلغ (ریال)
            <input
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
              required
              inputMode="numeric"
            />
          </label>
          <label>
            فیش واریز (اختیاری)
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => setDepositFile(e.target.files?.[0] ?? null)}
            />
          </label>
          {error && <Alert variant="error">{error}</Alert>}
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'در حال ثبت…' : 'ثبت درخواست واریز'}
          </button>
        </form>
      </Modal>

      <Modal open={modal === 'withdraw'} title="برداشت از کیف" onClose={() => setModal(null)}>
        {banks.length === 0 ? (
          <Alert variant="info">
            ابتدا در <Link to="/account">حساب کاربری</Link> یک شبا ثبت کنید.
          </Alert>
        ) : (
          <form onSubmit={handleWithdraw} className="form-stack">
            <label>
              حساب بانکی
              <select
                value={withdrawBankId}
                onChange={(e) => setWithdrawBankId(e.target.value)}
                required
              >
                {banks.map((b) => (
                  <option key={b.id} value={b.id} disabled={b.status !== 'VERIFIED'}>
                    {b.bankName} — {b.iban} ({b.status === 'VERIFIED' ? 'تأیید' : 'در انتظار'})
                  </option>
                ))}
              </select>
            </label>
            <label>
              مبلغ (ریال)
              <input
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                required
                inputMode="numeric"
              />
            </label>
            {error && <Alert variant="error">{error}</Alert>}
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'در حال ثبت…' : 'ثبت درخواست برداشت'}
            </button>
          </form>
        )}
      </Modal>

      <Modal open={modal === 'convert'} title="تبدیل ریال ↔ طلا" onClose={() => setModal(null)}>
        <form onSubmit={handleConvert} className="form-stack">
          <div className="segmented">
            <button
              type="button"
              className={convertDirection === 'RIAL_TO_GOLD' ? 'active' : ''}
              onClick={() => setConvertDirection('RIAL_TO_GOLD')}
            >
              ریال → طلا
            </button>
            <button
              type="button"
              className={convertDirection === 'GOLD_TO_RIAL' ? 'active' : ''}
              onClick={() => setConvertDirection('GOLD_TO_RIAL')}
            >
              طلا → ریال
            </button>
          </div>
          <label>
            {convertDirection === 'RIAL_TO_GOLD' ? 'مبلغ ریال' : 'مقدار طلا (گرم)'}
            <input
              value={convertAmount}
              onChange={(e) => setConvertAmount(e.target.value)}
              required
              inputMode="decimal"
            />
          </label>
          {error && <Alert variant="error">{error}</Alert>}
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'در حال پردازش…' : 'ثبت تبدیل'}
          </button>
        </form>
      </Modal>
      </PageMain>
    </PageContainer>
  );
}
