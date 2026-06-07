import { useEffect, useState } from 'react';
import { adminListOrders, adminOrderAction, ApiError } from '../../api';
import { PageHeader } from '../../components/layout/PageShell';
import { Alert } from '../../components/Modal';
import { formatDate, formatGram, formatRial } from '../../lib/format';
import { labelOrderSide, labelOrderStatus } from '../../lib/labels';

function orderInstrumentName(order: Record<string, unknown>): string {
  const inst = order.instrument;
  if (typeof inst === 'string' && inst.trim()) return inst;
  if (inst && typeof inst === 'object' && 'nameFa' in inst) {
    const name = (inst as { nameFa?: string }).nameFa;
    if (name?.trim()) return name;
  }
  const slug = order.instrumentSlug;
  return typeof slug === 'string' && slug.trim() ? slug : '—';
}

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function load() {
    setLoading(true);
    try {
      setOrders(await adminListOrders({ needsAction: true, limit: '50' }));
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function action(id: string, act: string) {
    setErr('');
    try {
      await adminOrderAction(id, act);
      setMsg(`عملیات ${act} انجام شد`);
      await load();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا');
    }
  }

  return (
    <div className="admin-page">
      <PageHeader title="سفارش‌ها" subtitle="سفارش‌های نیازمند اقدام" />
      {msg && <Alert variant="success">{msg}</Alert>}
      {err && <Alert variant="error">{err}</Alert>}

      {loading ? (
        <p className="muted">در حال بارگذاری…</p>
      ) : orders.length === 0 ? (
        <p className="muted">سفارشی در انتظار نیست</p>
      ) : (
        <ul className="stack">
          {orders.map((o) => (
              <li key={String(o.id)} className="card admin-op-row">
                <div>
                  <span className={`badge badge-${String(o.side).toLowerCase()}`}>
                    {labelOrderSide(String(o.side))}
                  </span>
                  <strong>{orderInstrumentName(o)}</strong>
                  <p className="muted small">#{String(o.trackingCode)}</p>
                  <span className="status-pill">{labelOrderStatus(String(o.status))}</span>
                </div>
                <div className="admin-op-meta">
                  <span>{formatGram(String(o.quantity))}</span>
                  <span>{formatRial(String(o.totalRial))}</span>
                  <span className="muted small">{formatDate(String(o.createdAt))}</span>
                  <div className="admin-op-actions">
                    <button type="button" className="btn-primary small-btn" onClick={() => void action(String(o.id), 'complete')}>
                      تأیید + تسویه
                    </button>
                    <button type="button" className="btn-primary small-btn" onClick={() => void action(String(o.id), 'approve')}>
                      تأیید
                    </button>
                    <button type="button" className="btn-primary small-btn" onClick={() => void action(String(o.id), 'settle')}>
                      تسویه
                    </button>
                    <button type="button" className="btn-secondary small-btn" onClick={() => void action(String(o.id), 'reject')}>
                      رد
                    </button>
                  </div>
                </div>
              </li>
          ))}
        </ul>
      )}
    </div>
  );
}
