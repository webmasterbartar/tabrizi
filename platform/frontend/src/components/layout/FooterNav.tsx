import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { FOOTER_NAV, navKeyFromPath } from '../../lib/nav';

export function FooterNav() {
  const location = useLocation();
  const { user } = useAuth();
  const active = navKeyFromPath(location.pathname);

  return (
    <nav
      data-shared-footer-nav
      className="fixed bottom-0 left-0 right-0 z-50 md:hidden px-5 pb-4 pointer-events-none"
      aria-label="ناوبری پایین"
    >
      <div
        className="mx-auto max-w-[360px] h-14 rounded-full flex items-center justify-between gap-1 px-2 pointer-events-auto"
        style={{
          background: 'var(--shared-footer-bg)',
          border: '1px solid var(--shared-footer-border)',
          boxShadow: 'var(--shared-footer-shadow)',
        }}
      >
        {FOOTER_NAV.map((item) => {
          const isActive = active === item.key;
          const to = item.auth && !user ? `/login?next=${encodeURIComponent(item.to)}` : item.to;

          if (isActive) {
            return (
              <Link
                key={item.to}
                to={to}
                aria-current="page"
                className="h-10 rounded-full px-3.5 flex items-center gap-1.5 shrink-0 transition active:scale-95"
                style={{
                  background: 'var(--shared-footer-active-bg)',
                  color: 'var(--shared-footer-active-text)',
                  boxShadow: 'inset 0 -1px 0 rgba(0,0,0,.12)',
                }}
              >
                <span
                  className={`material-symbols-outlined ${item.filled ? 'icon-fill' : ''}`}
                  style={{ fontSize: '1.25rem' }}
                >
                  {item.icon}
                </span>
                <span className="text-[11px] font-bold leading-none">{item.label}</span>
              </Link>
            );
          }

          return (
            <Link
              key={item.to}
              to={to}
              className="shared-footer-nav-link w-10 h-10 rounded-full flex items-center justify-center transition active:scale-90"
              style={{ color: 'var(--shared-footer-muted)' }}
              aria-label={item.label}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '1.35rem' }}>
                {item.icon}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
