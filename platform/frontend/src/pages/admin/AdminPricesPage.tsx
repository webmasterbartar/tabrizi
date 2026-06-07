import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  adminCreateInstrument,
  adminListInstruments,
  adminPriceSyncStatus,
  adminSetInstrumentPrice,
  adminTriggerPriceSync,
  adminUpdateInstrument,
  ApiError,
  type AdminInstrument,
  type CreateInstrumentPayload,
  type PriceSyncStatus,
} from '../../api';
import { PageHeader } from '../../components/layout/PageShell';
import { Alert } from '../../components/Modal';

const CATEGORY_OPTIONS = [
  { value: 'GOLD', label: 'طلا' },
  { value: 'COIN', label: 'سکه' },
  { value: 'BAR', label: 'شمش' },
  { value: 'OTHER', label: 'سایر' },
] as const;

const UNIT_OPTIONS = [
  { value: 'GRAM', label: 'گرم' },
  { value: 'COUNT', label: 'عدد' },
] as const;

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

const EMPTY_CREATE: CreateInstrumentPayload = {
  slug: '',
  nameFa: '',
  category: 'GOLD',
  unit: 'GRAM',
  displayOrder: 0,
  isActive: true,
  buyPrice: '',
  sellPrice: '',
};

export function AdminPricesPage() {
  const [items, setItems] = useState<AdminInstrument[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState<CreateInstrumentPayload>(EMPTY_CREATE);
  const [creating, setCreating] = useState(false);

  const [priceDraft, setPriceDraft] = useState<
    Record<string, { buy: string; sell: string }>
  >({});
  const [savingPriceId, setSavingPriceId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<PriceSyncStatus | null>(null);
  const [syncing, setSyncing] = useState(false);

  const loadSync = useCallback(async () => {
    try {
      setSyncStatus(await adminPriceSyncStatus());
    } catch {
      setSyncStatus(null);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const list = await adminListInstruments();
      setItems(list);
      const draft: Record<string, { buy: string; sell: string }> = {};
      for (const row of list) {
        draft[row.id] = {
          buy: row.price?.buy ?? '',
          sell: row.price?.sell ?? '',
        };
      }
      setPriceDraft(draft);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا در بارگذاری');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    void loadSync();
  }, [load, loadSync]);

  const runManualSync = async () => {
    setSyncing(true);
    setErr('');
    try {
      const result = await adminTriggerPriceSync();
      setSyncStatus(result.status);
      setMsg(`همگام‌سازی انجام شد — ${result.updated} محصول به‌روز شد`);
      await load();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا در همگام‌سازی');
    } finally {
      setSyncing(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    const slug = createForm.slug.trim() || slugify(createForm.nameFa);
    if (!slug) {
      setErr('شناسه (slug) یا نام فارسی را وارد کنید');
      return;
    }
    if (!createForm.nameFa.trim()) {
      setErr('نام فارسی الزامی است');
      return;
    }
    const buyPrice = digitsOnly(createForm.buyPrice ?? '');
    const sellPrice = digitsOnly(createForm.sellPrice ?? '');
    if (!buyPrice || !sellPrice) {
      setErr('قیمت خرید و فروش را وارد کنید (فقط عدد)');
      return;
    }

    setCreating(true);
    try {
      await adminCreateInstrument({
        ...createForm,
        slug,
        nameFa: createForm.nameFa.trim(),
        buyPrice,
        sellPrice,
        displayOrder: createForm.displayOrder ?? 0,
      });
      setCreateForm(EMPTY_CREATE);
      setShowCreate(false);
      setMsg('محصول با موفقیت اضافه شد');
      await load();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا در ایجاد محصول');
    } finally {
      setCreating(false);
    }
  };

  const savePrice = async (id: string) => {
    const draft = priceDraft[id];
    if (!draft) return;
    const buyPrice = digitsOnly(draft.buy);
    const sellPrice = digitsOnly(draft.sell);
    if (!buyPrice || !sellPrice) {
      setErr('قیمت‌ها باید عدد باشند');
      return;
    }
    setSavingPriceId(id);
    setErr('');
    try {
      await adminSetInstrumentPrice(id, { buyPrice, sellPrice });
      setMsg('قیمت به‌روز شد');
      await load();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا در ذخیره قیمت');
    } finally {
      setSavingPriceId(null);
    }
  };

  const toggleActive = async (row: AdminInstrument) => {
    setTogglingId(row.id);
    setErr('');
    try {
      await adminUpdateInstrument(row.id, { isActive: !row.isActive });
      setMsg(row.isActive ? 'محصول غیرفعال شد' : 'محصول فعال شد');
      await load();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا در تغییر وضعیت');
    } finally {
      setTogglingId(null);
    }
  };

  const categoryLabel = (c: string) =>
    CATEGORY_OPTIONS.find((o) => o.value === c)?.label ?? c;

  const unitLabel = (u: string) =>
    UNIT_OPTIONS.find((o) => o.value === u)?.label ?? u;

  return (
    <div className="admin-page">
      <PageHeader
        title="قیمت‌ها و محصولات"
        subtitle="افزودن محصول، ویرایش قیمت و فعال/غیرفعال کردن در جدول سایت"
      >
        <button
          type="button"
          className="btn-primary"
          onClick={() => setShowCreate((v) => !v)}
        >
          {showCreate ? 'بستن فرم' : '+ محصول جدید'}
        </button>
      </PageHeader>

      {msg && <Alert variant="success">{msg}</Alert>}
      {err && <Alert variant="error">{err}</Alert>}

      <div className="card" style={{ marginBottom: 16 }}>
        <h2 className="section-title">ربات قیمت (price-updater)</h2>
        {syncStatus?.configured ? (
          <>
            <p className="muted small">
              منبع: {syncStatus.apiUrl || '—'} · هر{' '}
              {Math.round((syncStatus.fetchIntervalMs ?? 0) / 1000)} ثانیه
            </p>
            <p className="muted small">
              آخرین sync: {syncStatus.lastSyncAt ?? '—'} · محصولات دریافتی:{' '}
              {syncStatus.productCount}
              {syncStatus.lastError ? ` · خطا: ${syncStatus.lastError}` : ''}
            </p>
            {syncStatus.products.length > 0 && (
              <ul className="stack" style={{ marginTop: 10 }}>
                {syncStatus.products.slice(0, 12).map((p) => (
                  <li key={p.externalSlug} className="small muted">
                    {p.instrumentSlug} ← {p.externalSlug}: خرید {p.buy_price.toLocaleString('fa-IR')} /
                    فروش {p.sell_price.toLocaleString('fa-IR')}
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className="muted">
            PRICE_API_URL در backend تنظیم نشده. در Docker:{' '}
            <code>http://price-updater:3000/api/prices</code>
          </p>
        )}
        <button
          type="button"
          className="btn-secondary small-btn"
          style={{ marginTop: 10 }}
          disabled={syncing || !syncStatus?.configured}
          onClick={() => void runManualSync()}
        >
          {syncing ? 'در حال sync…' : 'همگام‌سازی دستی'}
        </button>
      </div>

      {showCreate && (
        <form className="card form-stack admin-create-form" onSubmit={handleCreate}>
          <h2 className="section-title">افزودن محصول</h2>
          <div className="admin-form-grid">
            <label>
              نام فارسی *
              <input
                value={createForm.nameFa}
                onChange={(e) => {
                  const nameFa = e.target.value;
                  setCreateForm((f) => ({
                    ...f,
                    nameFa,
                    slug: f.slug || slugify(nameFa),
                  }));
                }}
                placeholder="مثلاً طلای ۱۸ عیار"
                dir="rtl"
                required
              />
            </label>
            <label>
              شناسه (slug) *
              <input
                value={createForm.slug}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, slug: slugify(e.target.value) }))
                }
                placeholder="gold-18"
                dir="ltr"
                required
              />
            </label>
            <label>
              دسته
              <select
                value={createForm.category}
                onChange={(e) =>
                  setCreateForm((f) => ({
                    ...f,
                    category: e.target.value as CreateInstrumentPayload['category'],
                  }))
                }
              >
                {CATEGORY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              واحد
              <select
                value={createForm.unit}
                onChange={(e) =>
                  setCreateForm((f) => ({
                    ...f,
                    unit: e.target.value as CreateInstrumentPayload['unit'],
                  }))
                }
              >
                {UNIT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              ترتیب نمایش
              <input
                type="number"
                value={createForm.displayOrder ?? 0}
                onChange={(e) =>
                  setCreateForm((f) => ({
                    ...f,
                    displayOrder: parseInt(e.target.value, 10) || 0,
                  }))
                }
              />
            </label>
            <label className="admin-checkbox-row">
              <input
                type="checkbox"
                checked={createForm.isActive ?? true}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, isActive: e.target.checked }))
                }
              />
              فعال در جدول قیمت
            </label>
            <label>
              قیمت خرید (ریال) *
              <input
                value={createForm.buyPrice ?? ''}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, buyPrice: e.target.value }))
                }
                inputMode="numeric"
                dir="ltr"
                required
              />
            </label>
            <label>
              قیمت فروش (ریال) *
              <input
                value={createForm.sellPrice ?? ''}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, sellPrice: e.target.value }))
                }
                inputMode="numeric"
                dir="ltr"
                required
              />
            </label>
          </div>
          <div className="admin-form-actions">
            <button type="submit" className="btn-primary" disabled={creating}>
              {creating ? 'در حال ذخیره…' : 'ذخیره محصول'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setShowCreate(false);
                setCreateForm(EMPTY_CREATE);
              }}
            >
              انصراف
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="muted">در حال بارگذاری…</p>
      ) : items.length === 0 ? (
        <div className="card">
          <p className="muted">هنوز محصولی ثبت نشده. با «محصول جدید» اولین مورد را اضافه کنید.</p>
        </div>
      ) : (
        <div className="card admin-table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>نام</th>
                <th>slug</th>
                <th>دسته</th>
                <th>واحد</th>
                <th>خرید</th>
                <th>فروش</th>
                <th>وضعیت</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id} className={row.isActive ? '' : 'row-muted'}>
                  <td>{row.nameFa}</td>
                  <td dir="ltr">{row.slug}</td>
                  <td>{categoryLabel(row.category)}</td>
                  <td>{unitLabel(row.unit)}</td>
                  <td>
                    <input
                      className="table-input"
                      value={priceDraft[row.id]?.buy ?? row.price?.buy ?? ''}
                      onChange={(e) =>
                        setPriceDraft((d) => ({
                          ...d,
                          [row.id]: {
                            ...d[row.id],
                            buy: e.target.value,
                            sell: d[row.id]?.sell ?? row.price?.sell ?? '',
                          },
                        }))
                      }
                      dir="ltr"
                    />
                  </td>
                  <td>
                    <input
                      className="table-input"
                      value={priceDraft[row.id]?.sell ?? row.price?.sell ?? ''}
                      onChange={(e) =>
                        setPriceDraft((d) => ({
                          ...d,
                          [row.id]: {
                            buy: d[row.id]?.buy ?? row.price?.buy ?? '',
                            sell: e.target.value,
                          },
                        }))
                      }
                      dir="ltr"
                    />
                  </td>
                  <td>
                    <span className={row.isActive ? 'badge-ok' : 'badge-muted'}>
                      {row.isActive ? 'فعال' : 'غیرفعال'}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn-secondary small-btn"
                        disabled={savingPriceId === row.id}
                        onClick={() => void savePrice(row.id)}
                      >
                        {savingPriceId === row.id ? '…' : 'قیمت'}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary small-btn"
                        disabled={togglingId === row.id}
                        onClick={() => void toggleActive(row)}
                      >
                        {togglingId === row.id
                          ? '…'
                          : row.isActive
                            ? 'غیرفعال'
                            : 'فعال'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
