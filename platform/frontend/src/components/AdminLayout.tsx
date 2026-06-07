import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const NAV = [
  { to: '/admin', label: 'داشبورد', end: true },
  { to: '/admin/operations', label: 'عملیات' },
  { to: '/admin/orders', label: 'سفارش‌ها' },
  { to: '/admin/users', label: 'کاربران' },
  { to: '/admin/prices', label: 'قیمت‌ها' },
  { to: '/admin/reports', label: 'گزارش‌ها' },
  { to: '/admin/announcements', label: 'اعلان‌ها' },
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <strong>پنل مدیر</strong>
          <span className="muted small">طلای تبریزی</span>
        </div>
        <nav className="admin-nav">
          {NAV.map((item) => {
            const active = item.end
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={active ? 'active' : ''}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="admin-sidebar-foot">
          <Link to="/" className="small">
            ← بازگشت به سایت
          </Link>
          <button type="button" className="link-btn" onClick={() => void logout()}>
            خروج
          </button>
          <span className="muted small">{user?.phone}</span>
        </div>
      </aside>
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
