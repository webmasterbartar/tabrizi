import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, isAdmin } = useAuth();

  if (loading) {
    return <p className="page muted">در حال بارگذاری…</p>;
  }

  if (!user) {
    return <Navigate to="/login?next=/admin" replace />;
  }

  if (!isAdmin) {
    return (
      <div className="page">
        <div className="card">
          <h1>دسترسی محدود</h1>
          <p className="muted">
            شماره شما در لیست مدیران (ADMIN_PHONES) نیست. با پشتیبانی تماس بگیرید.
          </p>
        </div>
      </div>
    );
  }

  return children;
}
