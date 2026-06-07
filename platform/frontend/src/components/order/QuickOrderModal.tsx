import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ApiError,
  createOrder,
  fetchReceivingAccounts,
  fetchWallet,
  uploadFile,
  type PriceInstrument,
  type ReceivingAccount,
} from '../../api';
import type { QuickOrderOpenConfig } from '../../contexts/QuickOrderContext';
import { formatGoldPriceLine, isGoldGramInstrument, unitLabelFa } from '../../lib/goldPrice';
import { formatMoneyFa, parseRialNumber, toEnglishDigits } from '../../lib/formatFa';

const PAYMENTS_BUY = [
  { id: 'WALLET_RIAL', label: 'کیف پول ریالی', icon: 'account_balance_wallet' },
  { id: 'PAY_TODAY', label: 'پرداخت امروزی', icon: 'today' },
  { id: 'PAY_TOMORROW', label: 'پرداخت فردایی', icon: 'event_upcoming' },
  { id: 'CARD_TERMINAL_NATIONAL_ID', label: 'کارتخوان', icon: 'point_of_sale' },
  { id: 'BANK_TRANSFER', label: 'واریز بانکی', icon: 'account_balance' },
] as const;

const GRAM_CHIPS = [0.5, 1, 2.5, 5, 10];
const COUNT_CHIPS = [1, 2, 5, 10];
const MAX_GRAMS = 10;
const STEPS = ['مقدار', 'پرداخت', 'تأیید'] as const;

type Props = {
  open: boolean;
  config: QuickOrderOpenConfig | null;
  prices: PriceInstrument[];
  onClose: () => void;
  onSuccess?: () => void;
};

function formatDecimalFa(n: number): string {
  return (Math.round(n * 100) / 100).toLocaleString('fa-IR', { maximumFractionDigits: 2 });
}

function needsReceipt(payment: string, side: 'BUY' | 'SELL') {
  return side === 'BUY' && payment !== 'WALLET_RIAL';
}

function resolvePrice(
  inst: PriceInstrument | undefined,
  config: QuickOrderOpenConfig | null,
  side: 'BUY' | 'SELL',
): number {
  const fromConfig = config?.price ? parseRialNumber(config.price) : 0;
  if (inst?.price) {
    const fromInst = side === 'SELL' ? parseRialNumber(inst.price.sell) : parseRialNumber(inst.price.buy);
    if (fromInst > 0) return fromInst;
  }
  return fromConfig;
}

export function QuickOrderModal({ open, config, prices, onClose, onSuccess }: Props) {
  const side = config?.side ?? 'BUY';
  const isSell = side === 'SELL';
  const lockProduct = config?.lockProduct === true;

  const [step, setStep] = useState(1);
  const [slug, setSlug] = useState('gold-18');
  const [grams, setGrams] = useState(1);
  const [moneyInput, setMoneyInput] = useState('');
  const [gramsInput, setGramsInput] = useState('');
  const [payment, setPayment] = useState('WALLET_RIAL');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [destination, setDestination] = useState<ReceivingAccount | null>(null);
  const [, setAccounts] = useState<ReceivingAccount[]>([]);
  const [walletRial, setWalletRial] = useState<number | null>(null);
  const [terms, setTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<{ trackingCode: string; note: string } | null>(null);

  const tradable = useMemo(() => {
    const list = Array.isArray(prices) ? prices : [];
    return list.filter((p) => p.isActive && p.price && parseRialNumber(p.price.buy) > 0);
  }, [prices]);

  const selected =
    tradable.find((p) => p.slug === slug) ??
    tradable.find((p) => config?.product && p.nameFa === config.product) ??
    tradable[0];

  const unitLabel = selected ? unitLabelFa(selected.unit, selected.slug) : config?.unit ?? '۱ گرم';
  const isCount = selected?.unit === 'COUNT' || (config?.unit ?? '').includes('عدد');
  const isGoldGram = selected ? isGoldGramInstrument(selected) : !isCount;

  const priceNum = resolvePrice(selected, config, side);
  const totalRial = Math.round(grams * priceNum);
  const needsApproval = grams > MAX_GRAMS;
  const showReceipt = needsReceipt(payment, side);
  const actionLabel = isSell ? 'فروش' : 'خرید';
  const productName = selected?.nameFa ?? config?.product ?? 'طلای ۱۸ عیار';
  const amountChips = isCount ? COUNT_CHIPS : GRAM_CHIPS;
  const amountUnit = isCount ? 'عدد' : 'گرم';

  const resetFromConfig = useCallback(() => {
    if (!config) return;
    const match =
      (config.slug && tradable.find((p) => p.slug === config.slug)) ||
      (config.product && tradable.find((p) => p.nameFa === config.product)) ||
      tradable.find((p) => p.slug === 'gold-18') ||
      tradable[0];
    if (match) setSlug(match.slug);
    else if (config.slug) setSlug(config.slug);
    setGrams(config.grams ?? 1);
    setStep(1);
    setPayment('WALLET_RIAL');
    setReceiptFile(null);
    setTerms(false);
    setError('');
    setSuccess(null);
  }, [config, tradable]);

  useEffect(() => {
    if (!open || !config) return;
    resetFromConfig();
    void (async () => {
      try {
        const [w, acc] = await Promise.all([fetchWallet(), fetchReceivingAccounts()]);
        setWalletRial(parseRialNumber(w.balanceRial));
        setAccounts(acc);
        if (acc.length) {
          const idx = Number(localStorage.getItem('gbm-payment-destination-index') || '-1');
          const next = (idx + 1) % acc.length;
          localStorage.setItem('gbm-payment-destination-index', String(next));
          setDestination(acc[next]!);
        }
      } catch {
        /* ignore */
      }
    })();
  }, [open, config, resetFromConfig]);

  useEffect(() => {
    if (!open) return;
    setGramsInput(formatDecimalFa(grams));
    setMoneyInput(formatMoneyFa(totalRial));
  }, [open, grams, totalRial]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  if (!open || !config) return null;

  function handleGramsChange(raw: string) {
    setGramsInput(raw);
    const n = Number(toEnglishDigits(raw).replace(/[^\d.]/g, '')) || 0;
    setGrams(Math.max(0, n));
  }

  function handleMoneyChange(raw: string) {
    setMoneyInput(raw);
    const money = parseRialNumber(raw);
    setGrams(priceNum > 0 ? money / priceNum : 0);
  }

  function validateStep(s: number): boolean {
    if (s === 1) {
      if (!(priceNum > 0)) {
        setError('قیمت محصول در دسترس نیست.');
        return false;
      }
      if (!(grams > 0)) {
        setError('مقدار را وارد کنید.');
        return false;
      }
    }
    if (s === 2 && side === 'BUY' && payment === 'WALLET_RIAL') {
      if (walletRial != null && walletRial < totalRial) {
        setError(`موجودی کیف پول کافی نیست.`);
        return false;
      }
    }
    if (s === 2 && showReceipt && !receiptFile) {
      setError('فیش پرداخت را انتخاب کنید.');
      return false;
    }
    setError('');
    return true;
  }

  async function handleSubmit(e?: FormEvent) {
    e?.preventDefault();
    if (!validateStep(1) || !validateStep(2)) return;
    if (!terms) {
      setError('شرایط را بپذیرید.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      let receiptFileId: string | undefined;
      if (showReceipt && receiptFile) {
        const up = await uploadFile('/files/receipt', receiptFile);
        receiptFileId = up.id;
      }
      const order = await createOrder({
        side,
        instrumentSlug: slug,
        productNameFa: productName,
        quantity: String(grams),
        paymentMethod: payment,
        receiptFileId,
      });
      setSuccess({
        trackingCode: order.trackingCode,
        note:
          side === 'BUY' && payment === 'WALLET_RIAL'
            ? 'مبلغ از کیف پول کسر شد. سفارش در انتظار بررسی است.'
            : showReceipt
              ? 'فیش ثبت شد. مدیر سفارش را بررسی می‌کند.'
              : 'وضعیت سفارش در بخش درخواست‌ها قابل مشاهده است.',
      });
      onSuccess?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'خطا در ثبت درخواست');
    } finally {
      setSubmitting(false);
    }
  }

  function nextStep() {
    if (!validateStep(step)) return;
    if (step < 3) {
      setStep(step + 1);
      return;
    }
    void handleSubmit();
  }

  const nextLabel =
    step === 3
      ? needsApproval
        ? 'ارسال برای تأیید'
        : isSell
          ? 'ثبت فروش'
          : 'ثبت سفارش'
      : 'ادامه';

  const priceLine =
    priceNum > 0 && isGoldGram
      ? formatGoldPriceLine(priceNum)
      : priceNum > 0
        ? `${formatMoneyFa(priceNum)} ریال / ${amountUnit}`
        : '—';

  return (
    <div
      id="global-buy-modal"
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center sm:p-4"
      data-gbm-mode={isSell ? 'sell' : 'buy'}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gbm-dialog-title"
    >
      <button type="button" className="gbm-backdrop absolute inset-0 z-0" aria-hidden="true" tabIndex={-1} onClick={onClose} />

      <section className="gbm-panel-shell relative z-10 w-full sm:max-w-[400px] flex flex-col">
        <div className="gbm-handle-wrap sm:hidden">
          <span className="gbm-handle" />
        </div>

        <header className="gbm-header">
          <div className="gbm-header-top">
            <div className="min-w-0">
              <span className={`gbm-tag ${isSell ? 'sell' : 'buy'}`}>{actionLabel}</span>
              <h2 id="gbm-dialog-title" className="gbm-title">
                {productName}
              </h2>
              <p className="gbm-price-line">{priceLine}</p>
            </div>
            <button type="button" onClick={onClose} className="gbm-icon-btn" aria-label="بستن">
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          {!success && (
            <div className="gbm-progress-wrap">
              <div className="gbm-progress-track">
                <div className="gbm-progress-fill" style={{ width: `${(step / STEPS.length) * 100}%` }} />
              </div>
              <div className="gbm-progress-labels">
                {STEPS.map((label, i) => (
                  <span key={label} className={step === i + 1 ? 'active' : step > i + 1 ? 'done' : ''}>
                    {label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </header>

        <div className="gbm-body">
          {success ? (
            <div className="gbm-success">
              <div className="gbm-success-icon">
                <span className="material-symbols-outlined icon-fill">check_circle</span>
              </div>
              <h3 className="gbm-success-title">
                {needsApproval ? 'برای تأیید ارسال شد' : 'سفارش ثبت شد'}
              </h3>
              <p className="gbm-muted text-sm mt-2">
                کد پیگیری: <b className="gbm-primary-text">{formatMoneyFa(success.trackingCode)}</b>
              </p>
              <p className="gbm-muted text-xs mt-2 leading-6">{success.note}</p>
            </div>
          ) : (
            <>
              {step === 1 && (
                <div className="gbm-step-content">
                  {!lockProduct && (
                    <label className="gbm-product-picker">
                      <span className="gbm-field-label">انتخاب محصول</span>
                      <select
                        className="gbm-input gbm-product-select"
                        value={slug}
                        onChange={(e) => setSlug(e.target.value)}
                      >
                        {tradable.map((p) => (
                          <option key={p.slug} value={p.slug}>
                            {p.nameFa}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <div className="gbm-hero-total">
                    <span className="gbm-muted text-xs">مبلغ {actionLabel}</span>
                    <span className="gbm-hero-amount">{formatMoneyFa(totalRial)}</span>
                    <span className="gbm-muted text-xs">ریال</span>
                  </div>

                  <div className="gbm-chips">
                    {amountChips.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        className={`gbm-chip ${grams === amt ? 'active' : ''}`}
                        onClick={() => setGrams(amt)}
                      >
                        {amt.toLocaleString('fa-IR')}
                        {!isCount && <span className="gbm-chip-unit">{amountUnit}</span>}
                      </button>
                    ))}
                  </div>

                  <div className="gbm-fields">
                    <label>
                      <span className="gbm-field-label">{isCount ? 'تعداد' : 'گرم'}</span>
                      <input
                        className="gbm-input"
                        inputMode="decimal"
                        value={gramsInput}
                        onChange={(e) => handleGramsChange(e.target.value)}
                      />
                    </label>
                    <label>
                      <span className="gbm-field-label">ریال</span>
                      <input
                        className="gbm-input"
                        inputMode="numeric"
                        value={moneyInput}
                        onChange={(e) => handleMoneyChange(e.target.value)}
                      />
                    </label>
                  </div>

                  <p className="gbm-unit-hint">
                    واحد: <b className="gbm-text">{unitLabel}</b>
                    {needsApproval && (
                      <span className="gbm-error mr-2"> · بالاتر از سقف {MAX_GRAMS.toLocaleString('fa-IR')} {amountUnit}</span>
                    )}
                  </p>
                </div>
              )}

              {step === 2 && (
                <div className="gbm-step-content space-y-2">
                  {(isSell ? PAYMENTS_BUY.slice(0, 1) : PAYMENTS_BUY).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`gbm-payment ${payment === p.id ? 'active' : ''}`}
                      onClick={() => setPayment(p.id)}
                    >
                      <span className="material-symbols-outlined">{p.icon}</span>
                      <span className="flex-1 text-right font-bold text-sm">{p.label}</span>
                      <span className="material-symbols-outlined gbm-check">
                        {payment === p.id ? 'check_circle' : 'circle'}
                      </span>
                    </button>
                  ))}

                  {showReceipt && destination && (
                    <div className="gbm-highlight">
                      <p className="text-xs gbm-muted">
                        واریز به <b className="gbm-text">{destination.bankName}</b>
                      </p>
                      <p className="text-[11px] gbm-muted mt-1 font-mono" dir="ltr">
                        {destination.iban}
                      </p>
                      <label className="gbm-upload">
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          className="sr-only"
                          onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                        />
                        <span className="material-symbols-outlined text-lg">upload</span>
                        <span className="text-xs font-bold">{receiptFile?.name ?? 'بارگذاری فیش'}</span>
                      </label>
                    </div>
                  )}

                  {side === 'BUY' && payment === 'WALLET_RIAL' && walletRial != null && walletRial < totalRial && (
                    <p className="gbm-wallet-warn text-xs">
                      موجودی {formatMoneyFa(walletRial)} ریال — نیاز {formatMoneyFa(totalRial)} ریال
                    </p>
                  )}
                </div>
              )}

              {step === 3 && (
                <div className="gbm-step-content">
                  <div className="gbm-summary">
                    <div className="gbm-summary-row">
                      <span className="gbm-muted">مقدار</span>
                      <b>
                        {formatDecimalFa(grams)} {amountUnit}
                      </b>
                    </div>
                    <div className="gbm-summary-row">
                      <span className="gbm-muted">{isSell ? 'دریافت' : 'پرداخت'}</span>
                      <b>{PAYMENTS_BUY.find((p) => p.id === payment)?.label}</b>
                    </div>
                    <div className="gbm-divider" />
                    <div className="gbm-summary-row gbm-summary-total">
                      <span className="gbm-muted">جمع</span>
                      <b className="gbm-primary-text">{formatMoneyFa(totalRial)} ریال</b>
                    </div>
                  </div>
                  <label className="gbm-terms">
                    <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
                    <span>شرایط {actionLabel} را می‌پذیرم</span>
                  </label>
                </div>
              )}

              {error && <p className="gbm-error-msg">{error}</p>}
            </>
          )}
        </div>

        <footer className="gbm-footer">
          {success ? (
            <button type="button" className="gbm-next-btn" onClick={onClose}>
              بستن
            </button>
          ) : (
            <div className="gbm-footer-actions">
              <button
                type="button"
                className="gbm-prev-btn"
                onClick={() => (step > 1 ? setStep(step - 1) : onClose())}
                disabled={submitting}
              >
                {step > 1 ? 'قبلی' : 'انصراف'}
              </button>
              <button type="button" className="gbm-next-btn" onClick={nextStep} disabled={submitting}>
                {submitting ? '…' : nextLabel}
              </button>
            </div>
          )}
        </footer>
      </section>
    </div>
  );
}
