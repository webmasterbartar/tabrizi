import { type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, normalizePhone } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../hooks/useTheme';

/** در dev پیش‌فرض ورود بدون OTP — با VITE_SIMPLE_LOGIN=false خاموش می‌شود */
function isSimpleLoginMode(): boolean {
  const flag = import.meta.env.VITE_SIMPLE_LOGIN as string | undefined;
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return import.meta.env.DEV;
}

export function LoginPage() {
  const { user, sendOtp, loginWithOtp, loginWithPhone } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') ?? '/';
  const simpleLogin = isSimpleLoginMode();

  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (user) navigate(next, { replace: true });
  }, [user, navigate, next]);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  async function handlePhoneSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const normalized = normalizePhone(phone);
      setPhone(normalized);

      if (simpleLogin) {
        await loginWithPhone(normalized);
        navigate(next, { replace: true });
        return;
      }

      const res = await sendOtp(normalized);
      setMessage(res.message);
      setCountdown(res.expiresInSeconds);
      setStep('otp');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'خطا در ورود');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginWithOtp(phone, code.trim());
      navigate(next, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'کد تأیید نامعتبر است');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-bg-glow" />
      <button type="button" className="auth-theme-btn" onClick={toggleTheme} aria-label="تغییر تم">
        <span className="material-symbols-outlined" style={{ fontSize: '1.2rem' }}>
          {dark ? 'dark_mode' : 'light_mode'}
        </span>
      </button>

      <div className="auth-card">
        <div className="flex justify-center mb-4">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg,#C9A84C,#8A5E0A)', boxShadow: '0 0 40px var(--auth-glow)' }}
          >
            <span className="material-symbols-outlined icon-fill text-white text-2xl">diamond</span>
          </div>
        </div>
        <h1 className="auth-title">ورود به طلای تبریزی</h1>
        <p className="auth-muted">
          {simpleLogin
            ? 'حالت توسعه — ورود با شماره موبایل (بدون کد تأیید)'
            : 'ورود با کد یک‌بارمصرف پیامکی'}
        </p>

        {step === 'phone' || simpleLogin ? (
          <form onSubmit={handlePhoneSubmit} className="auth-form">
            <label htmlFor="phone">شماره موبایل</label>
            <input
              id="phone"
              type="tel"
              inputMode="numeric"
              placeholder="۰۹۱۲۳۴۵۶۷۸۹"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              autoComplete="tel"
              autoFocus
            />
            <button type="submit" className="tabrizi-btn-primary" disabled={submitting}>
              {submitting ? 'در حال ورود…' : simpleLogin ? 'ورود' : 'دریافت کد تأیید'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="auth-form">
            <p className="auth-info">{message || `کد به ${phone} ارسال شد`}</p>
            <label htmlFor="code">کد تأیید</label>
            <input
              id="code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
              autoFocus
            />
            <button type="submit" className="tabrizi-btn-primary" disabled={submitting || code.length < 4}>
              {submitting ? 'در حال بررسی…' : 'ورود'}
            </button>
            <button
              type="button"
              className="auth-link w-full mt-3"
              disabled={countdown > 0 || submitting}
              onClick={() => {
                setStep('phone');
                setCode('');
              }}
            >
              {countdown > 0 ? `ارسال مجدد (${countdown})` : 'تغییر شماره'}
            </button>
          </form>
        )}

        {error && <p className="auth-error-text">{error}</p>}

        {simpleLogin && (
          <p className="text-xs text-center mt-4 tabrizi-muted leading-relaxed">
            برای ورود، backend باید با <code className="text-[10px]">AUTH_SIMPLE_LOGIN=true</code> و PostgreSQL
            فعال باشد.
          </p>
        )}

        <p className="text-center mt-6">
          <Link to="/" className="auth-link">
            بازگشت به صفحه اصلی
          </Link>
        </p>
      </div>
    </div>
  );
}
