import { type FormEvent, useEffect, useState } from 'react';
import {
  adminCreateAnnouncement,
  adminDeleteAnnouncement,
  adminListAnnouncements,
  adminUpdateAnnouncement,
  ApiError,
} from '../../api';
import { PageHeader } from '../../components/layout/PageShell';
import { Alert } from '../../components/Modal';

export function AdminAnnouncementsPage() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function load() {
    try {
      setItems(await adminListAnnouncements());
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا');
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      await adminCreateAnnouncement({ title: title.trim(), body: body.trim(), isActive: true });
      setTitle('');
      setBody('');
      setMsg('اعلان ایجاد شد');
      await load();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا');
    }
  }

  async function toggleActive(row: Record<string, unknown>) {
    try {
      await adminUpdateAnnouncement(String(row.id), { isActive: !row.isActive });
      await load();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا');
    }
  }

  async function remove(id: string) {
    if (!confirm('حذف این اعلان؟')) return;
    try {
      await adminDeleteAnnouncement(id);
      await load();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'خطا');
    }
  }

  return (
    <div className="admin-page">
      <PageHeader title="اعلان‌ها" subtitle="بنر صفحه اصلی" />
      {msg && <Alert variant="success">{msg}</Alert>}
      {err && <Alert variant="error">{err}</Alert>}

      <form onSubmit={handleCreate} className="card form-stack">
        <h2 className="section-title">اعلان جدید</h2>
        <label>
          عنوان
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </label>
        <label>
          متن
          <textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={3} />
        </label>
        <button type="submit" className="btn-primary">
          انتشار
        </button>
      </form>

      <ul className="stack section">
        {items.map((row) => (
          <li key={String(row.id)} className="card admin-op-row">
            <div>
              <strong>{String(row.title)}</strong>
              <p>{String(row.body)}</p>
              <span className="status-pill">{Boolean(row.isActive) ? 'فعال' : 'غیرفعال'}</span>
            </div>
            <div className="admin-op-actions">
              <button type="button" className="btn-secondary small-btn" onClick={() => void toggleActive(row)}>
                {Boolean(row.isActive) ? 'غیرفعال' : 'فعال'}
              </button>
              <button type="button" className="btn-secondary small-btn" onClick={() => void remove(String(row.id))}>
                حذف
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
