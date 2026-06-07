import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { adminDashboardStats, type AdminDashboardStats } from '../../api';
import { PageHeader } from '../../components/layout/PageShell';
import { formatGram, formatRial } from '../../lib/format';

export function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      try {
        setStats(await adminDashboardStats());
      } catch {
        setError('بارگذاری آمار ناموفق بود');
      }
    })();
  }, []);

  return (
    <div className="admin-page">
      <PageHeader title="داشبورد" subtitle="خلاصه وضعیت پلتفرم" />
      {error && <p className="error">{error}</p>}
      {stats && (
        <>
          <div className="admin-stat-grid">
            <StatCard label="کاربران" value={String(stats.usersTotal)} hint={`${stats.usersActive} فعال`} />
            <StatCard label="سفارش در انتظار" value={String(stats.ordersPending)} hint={`${stats.ordersToday} امروز`} />
            <StatCard label="عملیات باز" value={String(stats.operationsNeedsAction)} />
            <StatCard label="واریز در انتظار" value={String(stats.depositsPending)} />
            <StatCard label="برداشت در انتظار" value={String(stats.withdrawalsPending)} />
            <StatCard label="حواله در انتظار" value={String(stats.transfersPending)} />
            <StatCard label="کل ریال کیف‌ها" value={formatRial(stats.totalBalanceRial)} />
            <StatCard label="کل طلای کیف‌ها" value={formatGram(stats.totalBalanceGoldGrams)} />
            <StatCard label="اعلان فعال" value={String(stats.announcementsActive)} />
          </div>
          <div className="admin-quick-links">
            <Link to="/admin/operations">عملیات</Link>
            <Link to="/admin/orders">سفارش‌ها</Link>
            <Link to="/admin/users">کاربران</Link>
            <Link to="/admin/prices">قیمت‌ها</Link>
            <Link to="/admin/reports">گزارش کامل</Link>
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card admin-stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {hint && <span className="muted small">{hint}</span>}
    </div>
  );
}
