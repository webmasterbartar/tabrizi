import { type FormEvent, useEffect, useState } from 'react';
import {
  adminCreateUser,
  adminDepositUser,
  adminListUsers,
  adminUpdateUser,
  ApiError,
  type AdminCreateUserPayload,
} from '../../api';
import { PageHeader } from '../../components/layout/PageShell';
import { Alert, Modal } from '../../components/Modal';
import { useAuth } from '../../contexts/AuthContext';
import { formatRial, toEnglishDigits } from '../../lib/format';

const EMPTY_CREATE: AdminCreateUserPayload = {
  phone: '',
  fullName: '',
  username: '',
  email: '',
  role: 'USER',
  isActive: true,
};

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';

  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState<AdminCreateUserPayload>(EMPTY_CREATE);
  const [creating, setCreating] = useState(false);

  async function load(q?: string) {
    setLoading(true);
    setErr('');
    try {
      setUsers(await adminListUsers(q || undefined));
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    await load(search.trim() || undefined);
  }

  async function toggleActive(u: Record<string, unknown>) {
    try {
      await adminUpdateUser(String(u.id), { isActive: !u.isActive });
      setMsg('کاربر به‌روز شد');
      await load(search.trim() || undefined);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا');
    }
  }

  async function changeRole(u: Record<string, unknown>, role: 'USER' | 'ADMIN') {
    try {
      await adminUpdateUser(String(u.id), { role });
      setMsg('نقش کاربر به‌روز شد');
      await load(search.trim() || undefined);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا');
    }
  }

  async function manualDeposit(userId: string) {
    const amount = prompt('مبلغ واریز (ریال):');
    if (!amount) return;
    try {
      await adminDepositUser(userId, amount.replace(/\D/g, ''), 'واریز دستی مدیر');
      setMsg('واریز انجام شد');
      await load(search.trim() || undefined);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا');
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setErr('');
    setMsg('');
    try {
      const phone = toEnglishDigits(createForm.phone).replace(/\D/g, '');
      await adminCreateUser({
        phone,
        fullName: createForm.fullName?.trim() || undefined,
        username: createForm.username?.trim() || undefined,
        email: createForm.email?.trim() || undefined,
        role: createForm.role ?? 'USER',
        isActive: createForm.isActive ?? true,
      });
      setMsg('کاربر جدید ساخته شد');
      setShowCreate(false);
      setCreateForm(EMPTY_CREATE);
      await load(search.trim() || undefined);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا در ساخت کاربر');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="admin-page">
      <PageHeader title="کاربران" subtitle="جستجو، ساخت و مدیریت حساب‌ها">
        <button type="button" className="btn-primary" onClick={() => setShowCreate(true)}>
          + کاربر جدید
        </button>
      </PageHeader>

      <form onSubmit={handleSearch} className="admin-search form-stack">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="جستجو با شماره یا نام…"
        />
        <button type="submit" className="btn-secondary">
          جستجو
        </button>
      </form>

      {msg && <Alert variant="success">{msg}</Alert>}
      {err && <Alert variant="error">{err}</Alert>}

      {loading ? (
        <p className="muted">در حال بارگذاری…</p>
      ) : users.length === 0 ? (
        <p className="muted">کاربری یافت نشد.</p>
      ) : (
        <ul className="stack">
          {users.map((u) => (
            <li key={String(u.id)} className="card admin-op-row">
              <div>
                <strong>{String(u.phone)}</strong>
                <p className="muted small">{String(u.fullName ?? '—')}</p>
                <span className="status-pill">{String(u.role)}</span>
                {!u.isActive && (
                  <span className="status-pill status-pill-warn">غیرفعال</span>
                )}
              </div>
              <div className="admin-op-meta">
                {typeof u.wallet === 'object' && u.wallet !== null ? (
                  <span>
                    {formatRial(String((u.wallet as { balanceRial?: string }).balanceRial ?? 0))}
                  </span>
                ) : null}
                <div className="admin-op-actions">
                  {isSuperAdmin && u.role !== 'SUPER_ADMIN' && (
                    <select
                      className="admin-inline-select"
                      value={String(u.role)}
                      onChange={(e) =>
                        void changeRole(u, e.target.value as 'USER' | 'ADMIN')
                      }
                      aria-label="نقش کاربر"
                    >
                      <option value="USER">کاربر</option>
                      <option value="ADMIN">مدیر</option>
                    </select>
                  )}
                  <button
                    type="button"
                    className="btn-secondary small-btn"
                    onClick={() => void toggleActive(u)}
                  >
                    {Boolean(u.isActive) ? 'غیرفعال' : 'فعال'}
                  </button>
                  <button
                    type="button"
                    className="btn-primary small-btn"
                    onClick={() => void manualDeposit(String(u.id))}
                  >
                    واریز
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={showCreate} title="ساخت کاربر جدید" onClose={() => setShowCreate(false)}>
        <form onSubmit={handleCreate} className="form-stack admin-form-grid">
          <label>
            شماره موبایل *
            <input
              required
              inputMode="tel"
              placeholder="09123456789"
              value={createForm.phone}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, phone: e.target.value }))
              }
            />
          </label>
          <label>
            نام و نام خانوادگی
            <input
              value={createForm.fullName ?? ''}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, fullName: e.target.value }))
              }
            />
          </label>
          <label>
            نام کاربری
            <input
              value={createForm.username ?? ''}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, username: e.target.value }))
              }
            />
          </label>
          <label>
            ایمیل
            <input
              type="email"
              value={createForm.email ?? ''}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, email: e.target.value }))
              }
            />
          </label>
          {isSuperAdmin && (
            <label>
              نقش
              <select
                value={createForm.role ?? 'USER'}
                onChange={(e) =>
                  setCreateForm((f) => ({
                    ...f,
                    role: e.target.value as 'USER' | 'ADMIN',
                  }))
                }
              >
                <option value="USER">کاربر عادی</option>
                <option value="ADMIN">مدیر</option>
              </select>
            </label>
          )}
          <label className="admin-checkbox-row">
            <input
              type="checkbox"
              checked={createForm.isActive ?? true}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, isActive: e.target.checked }))
              }
            />
            حساب فعال باشد
          </label>
          <div className="admin-form-actions">
            <button type="button" className="btn-secondary" onClick={() => setShowCreate(false)}>
              انصراف
            </button>
            <button type="submit" className="btn-primary" disabled={creating}>
              {creating ? 'در حال ساخت…' : 'ساخت کاربر'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
