import { buildAnaGoldCookie } from '../config/ana-cookie';
import { config } from '../config/env';

export type AuthMode = 'cookie' | 'credentials' | 'none';

export function getAuthMode(): AuthMode {
  if (buildAnaGoldCookie()) return 'cookie';
  if (config.anaGold.username && config.anaGold.password) return 'credentials';
  return 'none';
}

export function isAuthError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return (
    msg.includes('unauthorized') ||
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('access_token') ||
    msg.includes('login failed') ||
    msg.includes('set ana_gold_access_token') ||
    msg.includes('احراز هویت')
  );
}

export function authHelpMessage(mode: AuthMode): string {
  if (mode === 'none') {
    return (
      'احراز هویت Ana Gold تنظیم نشده. در price-updater/.env یکی از این‌ها را بگذارید:\n' +
      '  ۱) ANA_GOLD_ACCESS_TOKEN — کوکی access_token_web بعد از ورود به panel.ana-gold.com\n' +
      '  ۲) ANA_GOLD_USERNAME + ANA_GOLD_PASSWORD — ورود خودکار API (بدون مرورگر)'
    );
  }
  if (mode === 'cookie') {
    return (
      'توکن Ana Gold منقضی شده یا از اکانت خارج شده‌اید.\n' +
      '  ۱) دوباره به panel.ana-gold.com وارد شوید\n' +
      '  ۲) DevTools → Application → Cookies → access_token_web\n' +
      '  ۳) مقدار جدید را در ANA_GOLD_ACCESS_TOKEN بگذارید و ربات را restart کنید\n' +
      '  (یا ANA_GOLD_USERNAME/PASSWORD را برای ورود خودکار تنظیم کنید)'
    );
  }
  return (
    'ورود با نام کاربری/رمز Ana Gold ناموفق بود. نام کاربری، رمز، یا ANA_GOLD_LOGIN_PATH را بررسی کنید.'
  );
}
