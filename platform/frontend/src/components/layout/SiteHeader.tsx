import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { fetchPrices } from '../../api';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../hooks/useTheme';
import { formatMoneyFa } from '../../lib/formatFa';
import { DESKTOP_NAV, navKeyFromPath } from '../../lib/nav';

type SiteHeaderProps = {
  onOpenMenu: () => void;
};

export function SiteHeader({ onOpenMenu }: SiteHeaderProps) {
  const { user, isAdmin } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const location = useLocation();
  const active = navKeyFromPath(location.pathname);
  const [liveBuy, setLiveBuy] = useState('—');

  useEffect(() => {
    void (async () => {
      try {
        const prices = await fetchPrices();
        const list = Array.isArray(prices) ? prices : [];
        const gold =
          list.find((p) => p.slug.includes('24') || p.nameFa.includes('۲۴')) ??
          list.find((p) => p.category === 'GOLD') ??
          list[0];
        if (gold?.price?.buy) setLiveBuy(formatMoneyFa(gold.price.buy));
      } catch {
        /* ignore */
      }
    })();
  }, []);

  return (
    <header
      id="app-header"
      className="w-full fixed top-0 z-50 md:sticky"
      style={{
        backgroundColor: 'var(--header-bg)',
        borderBottom: '1px solid var(--header-border)',
        boxShadow: 'var(--header-shadow, var(--card-shadow, 0 1px 4px rgba(0,0,0,.06)))',
      }}
    >
      <div className="max-w-lg md:max-w-6xl mx-auto px-4 md:px-0 h-14 md:h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenMenu}
            className="header-icon-btn md:hidden"
            aria-label="منو"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '1.3rem', color: 'var(--header-text)' }}>
              menu
            </span>
          </button>
          <Link to="/" className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg,#C9A84C,#8A5E0A)' }}
            >
              <span className="material-symbols-outlined icon-fill text-white" style={{ fontSize: '.95rem' }}>
                diamond
              </span>
            </div>
            <span className="text-base font-bold tracking-tight font-headline" style={{ color: '#C9A84C' }}>
              طلای تبریزی
            </span>
          </Link>
        </div>

        <nav className="hidden md:flex items-center gap-1 flex-1 justify-center" aria-label="ناوبری اصلی">
          <Link
            to="/"
            className={`header-nav-link flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium transition-all ${active === 'home' ? 'active' : ''}`}
            style={{ color: 'var(--header-muted)' }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>
              dashboard
            </span>
            پیشخوان
          </Link>
          {DESKTOP_NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`header-nav-link flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium transition-all ${active === item.key ? 'active' : ''}`}
              style={{ color: 'var(--header-muted)' }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>
                {item.icon}
              </span>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <div
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold leading-none"
            style={{
              background: 'var(--header-chip-bg)',
              border: '1px solid var(--header-chip-border)',
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full shrink-0 animate-pulse" style={{ background: '#2DC870' }} />
            <span style={{ color: 'var(--header-muted)' }}>طلا ۲۴:</span>
            <span className="flex flex-col items-end leading-tight">
              <span style={{ color: '#2DC870', direction: 'ltr', unicodeBidi: 'embed' }}>{liveBuy}</span>
            </span>
            <span
              className="material-symbols-outlined icon-fill"
              style={{ fontSize: '1rem', color: '#2DC870', verticalAlign: 'middle', lineHeight: 1 }}
            >
              arrow_drop_up
            </span>
          </div>

          <button type="button" onClick={toggleTheme} aria-label="تغییر تم" className="header-icon-btn">
            <span className="material-symbols-outlined" style={{ fontSize: '1.2rem', color: 'var(--header-muted)' }}>
              {dark ? 'dark_mode' : 'light_mode'}
            </span>
          </button>

          <Link to="/announcements" className="header-icon-btn relative" aria-label="اعلان‌ها">
            <span className="material-symbols-outlined" style={{ fontSize: '1.2rem', color: 'var(--header-muted)' }}>
              notifications
            </span>
          </Link>

          {isAdmin && (
            <Link
              to="/admin"
              aria-label="پنل مدیریت"
              className="hidden md:flex shrink-0 items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] md:text-xs font-bold transition-all hover:opacity-90"
              style={{
                background: 'rgba(201,168,76,.16)',
                color: '#C9A84C',
                border: '1px solid rgba(201,168,76,.32)',
              }}
            >
              <span className="material-symbols-outlined icon-fill text-[17px]">admin_panel_settings</span>
              <span className="hidden sm:inline max-w-[4.5rem] md:max-w-none truncate">پنل</span>
            </Link>
          )}

          <Link
            to={user ? '/account' : '/login'}
            className="header-profile-btn flex items-center justify-center md:justify-start gap-2 rounded-full w-9 h-9 md:w-auto md:h-auto md:pl-1 md:pr-2.5 md:py-1 transition-all"
            style={{ border: '1px solid var(--header-chip-border)' }}
          >
            <span className="material-symbols-outlined icon-fill md:hidden" style={{ fontSize: '1.25rem', color: 'var(--header-text)' }}>
              person
            </span>
            <span
              className="hidden md:block w-7 h-7 rounded-full overflow-hidden shrink-0"
              style={{ boxShadow: '0 0 0 1.5px var(--header-chip-border)' }}
            >
              <span
                className="w-full h-full flex items-center justify-center"
                style={{ background: 'var(--header-chip-bg)' }}
              >
                <span className="material-symbols-outlined icon-fill" style={{ fontSize: '1rem', color: '#C9A84C' }}>
                  person
                </span>
              </span>
            </span>
            <span
              className="hidden md:block text-xs font-semibold max-w-[7rem] truncate"
              style={{ color: 'var(--header-text)' }}
            >
              {user?.fullName ?? user?.phone ?? 'ورود'}
            </span>
            <span className="material-symbols-outlined hidden md:block" style={{ fontSize: '.9rem', color: 'var(--header-muted)' }}>
              expand_more
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
