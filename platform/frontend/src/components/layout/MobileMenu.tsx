import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { formatGram, formatRial } from '../../lib/format';
import { navKeyFromPath } from '../../lib/nav';

type MobileMenuProps = {
  open: boolean;
  onClose: () => void;
  walletGold?: string;
  walletEstimated?: string;
};

const MOBILE_LINKS = [
  { key: 'home' as const, to: '/', label: 'پیشخوان', icon: 'dashboard' },
  { key: 'prices' as const, to: '/prices', label: 'قیمت‌ها', icon: 'monitoring' },
  { key: 'orders' as const, to: '/orders', label: 'درخواست‌ها', icon: 'receipt_long' },
  { key: 'wallet' as const, to: '/wallet', label: 'کیف پول', icon: 'account_balance_wallet' },
  { key: 'transfers' as const, to: '/transfers', label: 'حواله‌ها', icon: 'swap_horiz' },
  { key: 'account' as const, to: '/account', label: 'تنظیمات', icon: 'settings' },
];

const BANK_LINKS = [
  { href: 'https://bmi.ir', label: 'بانک ملی' },
  { href: 'https://bankmellat.ir', label: 'بانک ملت' },
  { href: 'https://bki.ir', label: 'کشاورزی' },
  { href: 'https://sb24.ir', label: 'سامان' },
];

export function MobileMenu({ open, onClose, walletGold, walletEstimated }: MobileMenuProps) {
  const { user, isAdmin, logout } = useAuth();
  const location = useLocation();
  const active = navKeyFromPath(location.pathname);

  return (
    <div
      id="mobile-menu"
      className={`fixed inset-0 z-[70] ${open ? 'open pointer-events-auto' : 'pointer-events-none'}`}
      aria-hidden={!open}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute inset-0 bg-black/0 backdrop-blur-0 transition-all duration-300"
        id="mobile-menu-backdrop"
        aria-label="بستن منو"
      />
      <aside
        id="mobile-menu-panel"
        className="absolute top-0 right-0 h-full w-[312px] md:w-[360px] max-w-[86vw] translate-x-full transition-transform duration-300 ease-out overflow-y-auto"
        style={{
          background: 'var(--menu-bg)',
          color: 'var(--menu-text)',
          boxShadow: '0 0 40px rgba(0,0,0,.18)',
          borderLeft: '1px solid var(--menu-panel-border)',
          borderRadius: '0 0 0 1rem',
        }}
      >
        <div className="p-5 pb-4 border-b" style={{ background: 'var(--menu-head-bg)', borderColor: 'var(--menu-divider)' }}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center overflow-hidden"
                style={{ background: 'var(--menu-avatar-bg)', border: '1px solid rgba(201,168,76,.45)' }}
              >
                <span className="material-symbols-outlined icon-fill" style={{ color: '#C9A84C' }}>
                  person
                </span>
              </div>
              <div>
                <h2 className="text-base font-bold" style={{ color: 'var(--menu-text)' }}>
                  {user?.fullName ?? user?.phone ?? 'مهمان'}
                </h2>
                <p className="text-xs" style={{ color: 'var(--menu-muted)' }}>
                  کاربر طلای تبریزی
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center"
              style={{ background: 'var(--menu-close-bg)', color: 'var(--menu-close-text)' }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '1.1rem' }}>
                close
              </span>
            </button>
          </div>
          <div className="rounded-xl p-3 border" style={{ background: 'rgba(201,168,76,.08)', borderColor: 'rgba(201,168,76,.14)' }}>
            <div className="flex items-center justify-between text-xs" style={{ color: 'var(--menu-muted)' }}>
              <span>مانده طلا</span>
              <span>ارزش دارایی</span>
            </div>
            <div className="flex items-center justify-between mt-2 font-label font-bold">
              <span style={{ color: '#C9A84C' }}>{walletGold ?? '—'}</span>
              <span style={{ color: 'var(--menu-text)' }}>{walletEstimated ?? '—'}</span>
            </div>
          </div>
        </div>

        <nav className="py-2" aria-label="منوی موبایل">
          {MOBILE_LINKS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={`mobile-offcanvas-link flex items-center justify-between px-5 h-12 border-r-4 border-transparent ${active === item.key ? 'tabrizi-mobile-active' : ''}`}
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined">{item.icon}</span>
                <span>{item.label}</span>
              </div>
            </Link>
          ))}

          <div className="px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold" style={{ color: 'var(--menu-muted)' }}>
                اپلیکیشن‌های بانکی
              </span>
              <div className="h-px flex-1" style={{ background: 'var(--menu-divider)' }} />
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3">
              {BANK_LINKS.map((bank) => (
                <a
                  key={bank.href}
                  href={bank.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mobile-menu-bank-link rounded-2xl p-3 flex items-center gap-2 text-xs font-bold transition active:scale-[.98]"
                >
                  <span className="material-symbols-outlined text-[18px]" style={{ color: '#C9A84C' }}>
                    account_balance
                  </span>
                  {bank.label}
                </a>
              ))}
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold" style={{ color: 'var(--menu-muted)' }}>
                حساب کاربری
              </span>
              <div className="h-px flex-1" style={{ background: 'var(--menu-divider)' }} />
            </div>
          </div>

          {isAdmin && (
            <Link
              to="/admin"
              onClick={onClose}
              className="mobile-offcanvas-link flex items-center justify-between px-5 h-12 border-r-4 border-transparent"
              style={{ background: 'rgba(201,168,76,.08)' }}
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined icon-fill" style={{ color: '#C9A84C' }}>
                  admin_panel_settings
                </span>
                <span className="font-bold" style={{ color: '#C9A84C' }}>
                  پنل مدیریت
                </span>
              </div>
              <span className="material-symbols-outlined text-[18px]" style={{ color: '#C9A84C' }}>
                chevron_left
              </span>
            </Link>
          )}

          {user ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                void logout();
              }}
              className="mobile-offcanvas-link w-full flex items-center justify-between px-5 h-12 border-r-4 border-transparent text-right"
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined">logout</span>
                <span>خروج</span>
              </div>
            </button>
          ) : (
            <Link
              to="/login"
              onClick={onClose}
              className="mobile-offcanvas-link flex items-center justify-between px-5 h-12 border-r-4 border-transparent"
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined">login</span>
                <span>ورود</span>
              </div>
            </Link>
          )}
        </nav>
      </aside>
    </div>
  );
}

export function formatWalletMenuValues(gold?: string, estimated?: string) {
  return {
    gold: gold ? formatGram(gold) : undefined,
    estimated: estimated ? formatRial(estimated) : undefined,
  };
}
