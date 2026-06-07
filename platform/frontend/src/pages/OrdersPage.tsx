import { type FormEvent, useEffect, useState } from 'react';
import {
  ApiError,
  createOrder,
  createTransfer,
  fetchOrders,
  fetchPrices,
  fetchTransfers,
  fetchWallet,
  uploadFile,
  type GoldTransfer,
  type Order,
  type PriceInstrument,
} from '../api';
import { PageContainer, PageHeader, PageMain } from '../components/layout/PageShell';
import { Alert, Modal } from '../components/Modal';
import { formatDate, formatGram, formatRial, parseAmount } from '../lib/format';
import { labelOrderSide, labelOrderStatus, labelTransferStatus } from '../lib/labels';

export function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [prices, setPrices] = useState<PriceInstrument[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [productSlug, setProductSlug] = useState('gold-18');
  const [quantity, setQuantity] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('WALLET_RIAL');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [o, p] = await Promise.all([fetchOrders(), fetchPrices()]);
        const orderList = Array.isArray(o) ? o : [];
        const priceList = Array.isArray(p) ? p : [];
        setOrders(orderList);
        setPrices(priceList.filter((x) => x.isActive && x.price));
        if (priceList.length) setProductSlug(priceList[0]!.slug);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const selected = prices.find((p) => p.slug === productSlug);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      let receiptFileId: string | undefined;
      if (receiptFile) {
        const up = await uploadFile('/files/receipt', receiptFile);
        receiptFileId = up.id;
      }
      const product = prices.find((p) => p.slug === productSlug);
      await createOrder({
        side,
        instrumentSlug: productSlug,
        productNameFa: product?.nameFa,
        quantity: parseAmount(quantity),
        paymentMethod: side === 'BUY' ? paymentMethod : 'BANK_TRANSFER',
        receiptFileId,
      });
      setSuccess('سفارش ثبت شد.');
      setModalOpen(false);
      setQuantity('');
      setReceiptFile(null);
      setOrders(await fetchOrders());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'خطا در ثبت سفارش');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageContainer>
      <PageMain className="tabrizi-page">
      <PageHeader title="سفارش‌ها" subtitle="خرید و فروش طلا و سکه">
        <button type="button" className="tabrizi-btn-ghost" onClick={() => { setError(''); setModalOpen(true); }}>
          سفارش جدید
        </button>
      </PageHeader>

      {success && <Alert variant="success">{success}</Alert>}

      {loading ? (
        <p className="muted">در حال بارگذاری…</p>
      ) : orders.length === 0 ? (
        <p className="muted">سفارشی ثبت نشده</p>
      ) : (
        <ul className="stack">
          {orders.map((o) => (
            <li key={o.id} className="card order-card">
              <div className="order-head">
                <span className={`badge badge-${o.side.toLowerCase()}`}>
                  {labelOrderSide(o.side)}
                </span>
                <span className="muted small">#{o.trackingCode}</span>
              </div>
              <strong>{o.instrument.nameFa}</strong>
              <p>
                {formatGram(o.quantity)} — {formatRial(o.totalRial)}
              </p>
              <div className="order-foot">
                <span className="status-pill">{o.uiStatus || labelOrderStatus(o.status)}</span>
                <span className="muted small">{formatDate(o.createdAt)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={modalOpen} title="ثبت سفارش" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="form-stack">
          <div className="segmented">
            <button type="button" className={side === 'BUY' ? 'active' : ''} onClick={() => setSide('BUY')}>
              خرید
            </button>
            <button type="button" className={side === 'SELL' ? 'active' : ''} onClick={() => setSide('SELL')}>
              فروش
            </button>
          </div>

          <label>
            محصول
            <select value={productSlug} onChange={(e) => setProductSlug(e.target.value)} required>
              {prices.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.nameFa}
                </option>
              ))}
            </select>
          </label>

          {selected?.price && (
            <p className="muted small">
              نرخ {side === 'BUY' ? 'خرید' : 'فروش'}:{' '}
              {formatRial(side === 'BUY' ? selected.price.buy : selected.price.sell)}
            </p>
          )}

          <label>
            مقدار (گرم یا عدد)
            <input value={quantity} onChange={(e) => setQuantity(e.target.value)} required inputMode="decimal" />
          </label>

          {side === 'BUY' && (
            <label>
              روش پرداخت
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                <option value="WALLET_RIAL">کیف پول ریالی</option>
                <option value="BANK_TRANSFER">انتقال بانکی + فیش</option>
              </select>
            </label>
          )}

          {(side === 'SELL' || paymentMethod === 'BANK_TRANSFER') && (
            <label>
              فیش پرداخت
              <input type="file" accept="image/*,.pdf" onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)} />
            </label>
          )}

          {error && <Alert variant="error">{error}</Alert>}
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'در حال ثبت…' : 'ثبت سفارش'}
          </button>
        </form>
      </Modal>
      </PageMain>
    </PageContainer>
  );
}

export function TransfersPage() {
  const [transfers, setTransfers] = useState<GoldTransfer[]>([]);
  const [sellable, setSellable] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientNationalCode, setRecipientNationalCode] = useState('');
  const [recipientFullName, setRecipientFullName] = useState('');
  const [amountGrams, setAmountGrams] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    void (async () => {
      try {
        const [t, w] = await Promise.all([fetchTransfers(), fetchWallet()]);
        setTransfers(t);
        setSellable(w.sellableGoldGrams);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await createTransfer({
        recipientPhone,
        recipientNationalCode: recipientNationalCode.trim(),
        recipientFullName: recipientFullName.trim(),
        amountGrams: parseAmount(amountGrams),
        note: note.trim() || undefined,
        productNameFa: 'طلای ۱۸ عیار',
      });
      setSuccess('حواله ثبت شد و در انتظار تأیید مدیر است.');
      setRecipientPhone('');
      setRecipientNationalCode('');
      setRecipientFullName('');
      setAmountGrams('');
      setNote('');
      const [t, w] = await Promise.all([fetchTransfers(), fetchWallet()]);
      setTransfers(t);
      setSellable(w.sellableGoldGrams);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'خطا در ثبت حواله');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageContainer>
      <PageMain className="tabrizi-page">
      <PageHeader
        title="حواله طلا"
        subtitle={sellable ? `قابل حواله: ${formatGram(sellable)}` : undefined}
      />

      {success && <Alert variant="success">{success}</Alert>}

      <form onSubmit={handleSubmit} className="card form-stack">
        <label>
          موبایل گیرنده
          <input value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)} required />
        </label>
        <label>
          کد ملی گیرنده
          <input value={recipientNationalCode} onChange={(e) => setRecipientNationalCode(e.target.value)} required />
        </label>
        <label>
          نام گیرنده
          <input value={recipientFullName} onChange={(e) => setRecipientFullName(e.target.value)} required />
        </label>
        <label>
          مقدار (گرم)
          <input value={amountGrams} onChange={(e) => setAmountGrams(e.target.value)} required inputMode="decimal" />
        </label>
        <label>
          توضیح (اختیاری)
          <input value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        {error && <Alert variant="error">{error}</Alert>}
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? 'در حال ثبت…' : 'ثبت حواله'}
        </button>
      </form>

      <section className="section">
        <h2 className="section-title">تاریخچه</h2>
        {loading ? (
          <p className="muted">در حال بارگذاری…</p>
        ) : transfers.length === 0 ? (
          <p className="muted">حواله‌ای ثبت نشده</p>
        ) : (
          <ul className="stack">
            {transfers.map((t) => (
              <li key={t.id} className="card">
                <div className="order-head">
                  <strong>#{t.trackingCode}</strong>
                  <span className="status-pill">{labelTransferStatus(t.status)}</span>
                </div>
                <p>
                  {t.role === 'sender' ? 'به' : 'از'} {t.recipientFullName} — {formatGram(t.amountGrams)}
                </p>
                <span className="muted small">{formatDate(t.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      </PageMain>
    </PageContainer>
  );
}
