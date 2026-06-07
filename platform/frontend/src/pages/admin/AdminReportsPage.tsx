import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { adminDashboardStats, adminOpsStats, type AdminDashboardStats, type OpsStats } from '../../api';
import { PageHeader } from '../../components/layout/PageShell';
import { formatGram, formatRial } from '../../lib/format';

export function AdminReportsPage() {
  const [dash, setDash] = useState<AdminDashboardStats | null>(null);
  const [ops, setOps] = useState<OpsStats | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      try {
        const [d, o] = await Promise.all([adminDashboardStats(), adminOpsStats()]);
        setDash(d);
        setOps(o);
      } catch {
        setError('بارگذاری گزارش ناموفق بود');
      }
    })();
  }, []);

  return (
    <div className="admin-page">
      <PageHeader title="گزارش‌ها" subtitle="خلاصه عملکرد پلتفرم" />
      {error && <p className="error">{error}</p>}

      {dash && ops && (
        <>
          <section className="card admin-report-section">
            <h3 className="admin-report-heading">کاربران و کیف پول</h3>
            <dl className="admin-report-grid">
              <ReportRow label="کل کاربران" value={String(dash.usersTotal)} />
              <ReportRow label="کاربران فعال" value={String(dash.usersActive)} />
              <ReportRow label="مدیران" value={String(dash.admins ?? '—')} />
              <ReportRow label="تعداد کیف پول" value={String(dash.walletsCount ?? '—')} />
              <ReportRow label="مجموع ریال" value={formatRial(dash.totalBalanceRial)} />
              <ReportRow label="مجموع طلا" value={formatGram(dash.totalBalanceGoldGrams)} />
            </dl>
          </section>

          <section className="card admin-report-section">
            <h3 className="admin-report-heading">صف عملیات (نیاز به اقدام)</h3>
            <dl className="admin-report-grid">
              <ReportRow label="کل موارد باز" value={String(ops.needsAction)} link="/admin/operations" />
              <ReportRow label="سفارش در بررسی" value={String(ops.ordersPendingReview)} link="/admin/orders" />
              <ReportRow label="واریز" value={String(ops.depositsPending)} link="/admin/operations" />
              <ReportRow label="برداشت" value={String(ops.withdrawalsPending)} link="/admin/operations" />
              <ReportRow label="تبدیل" value={String(ops.convertsPending)} link="/admin/operations" />
              <ReportRow label="حواله" value={String(ops.transfersPending)} link="/admin/operations" />
            </dl>
          </section>

          <section className="card admin-report-section">
            <h3 className="admin-report-heading">سفارش‌ها و محتوا</h3>
            <dl className="admin-report-grid">
              <ReportRow label="سفارش‌های باز" value={String(dash.ordersPending)} link="/admin/orders" />
              <ReportRow label="سفارش امروز" value={String(dash.ordersToday)} />
              <ReportRow label="اعلان فعال" value={String(dash.announcementsActive)} link="/admin/announcements" />
            </dl>
          </section>
        </>
      )}
    </div>
  );
}

function ReportRow({ label, value, link }: { label: string; value: string; link?: string }) {
  return (
    <div className="admin-report-row">
      <dt className="muted">{label}</dt>
      <dd>
        <strong>{value}</strong>
        {link && (
          <Link to={link} className="admin-report-link">
            مشاهده
          </Link>
        )}
      </dd>
    </div>
  );
}
