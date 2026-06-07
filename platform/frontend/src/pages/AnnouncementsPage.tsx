import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchAnnouncements, type Announcement } from '../api';
import { PageContainer, PageHeader, PageMain } from '../components/layout/PageShell';
import { useAuth } from '../contexts/AuthContext';
import { formatDate } from '../lib/format';

export function AnnouncementsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      try {
        setItems(await fetchAnnouncements(50));
      } catch {
        setError('بارگذاری اعلان‌ها ناموفق بود');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <PageContainer>
      <PageMain className="tabrizi-page">
        <PageHeader
          title="اعلان‌ها"
          subtitle="پیام‌های عمومی مدیریت و اطلاع‌رسانی بازار"
        />

        {!user && (
          <p className="tabrizi-muted text-sm mb-4 leading-relaxed">
            برای اعلان‌های مربوط به سفارش و کیف پول،{' '}
            <Link to="/login?next=/announcements" className="auth-link">
              وارد حساب شوید
            </Link>
            . پیام‌های عمومی برای همه نمایش داده می‌شود.
          </p>
        )}

        {loading && <p className="muted">در حال بارگذاری…</p>}
        {error && <p className="error">{error}</p>}

        {!loading && !error && items.length === 0 && (
          <div className="tabrizi-card text-center py-10">
            <span className="material-symbols-outlined text-4xl tabrizi-muted mb-3">notifications_off</span>
            <p className="font-bold">اعلانی برای نمایش نیست</p>
            <p className="tabrizi-muted text-sm mt-2">هنوز اعلان فعالی ثبت نشده است.</p>
          </div>
        )}

        {!loading && !error && items.length > 0 && (
          <ul className="stack">
            {items.map((item) => (
              <li key={item.id} className="tabrizi-card">
                {item.title && <h2 className="tabrizi-section-title text-base mb-2">{item.title}</h2>}
                <p className="text-sm leading-7 whitespace-pre-wrap">{item.body}</p>
                <p className="tabrizi-muted text-xs mt-3">{formatDate(item.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </PageMain>
    </PageContainer>
  );
}
