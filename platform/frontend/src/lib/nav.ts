export type NavKey = 'home' | 'prices' | 'wallet' | 'orders' | 'transfers' | 'account';

export function navKeyFromPath(pathname: string): NavKey {
  if (pathname.startsWith('/prices')) return 'prices';
  if (pathname.startsWith('/wallet')) return 'wallet';
  if (pathname.startsWith('/orders')) return 'orders';
  if (pathname.startsWith('/transfers')) return 'transfers';
  if (pathname.startsWith('/account')) return 'account';
  return 'home';
}

export const DESKTOP_NAV = [
  { key: 'home' as const, to: '/', label: 'خانه', icon: 'home' },
  { key: 'prices' as const, to: '/prices', label: 'قیمت‌ها', icon: 'bar_chart' },
  { key: 'wallet' as const, to: '/wallet', label: 'دارایی‌ها', icon: 'account_balance_wallet' },
  { key: 'orders' as const, to: '/orders', label: 'تراکنش‌ها', icon: 'receipt_long' },
];

export const FOOTER_NAV = [
  { key: 'home' as const, to: '/', label: 'خانه', icon: 'home', filled: true },
  { key: 'prices' as const, to: '/prices', label: 'قیمت‌ها', icon: 'paid' },
  { key: 'wallet' as const, to: '/wallet', label: 'دارایی‌ها', icon: 'account_balance_wallet', auth: true },
  { key: 'orders' as const, to: '/orders', label: 'تراکنش‌ها', icon: 'receipt_long', auth: true },
  { key: 'account' as const, to: '/account', label: 'حساب', icon: 'account_circle', auth: true },
];
