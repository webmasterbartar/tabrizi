import { type FormEvent, useEffect, useState } from 'react';
import { ApiError, addBankAccount, fetchBankAccounts, updateProfile } from '../api';
import { PageContainer, PageHeader, PageMain } from '../components/layout/PageShell';
import { Alert } from '../components/Modal';
import { useAuth } from '../contexts/AuthContext';
import { labelBankStatus } from '../lib/labels';
import type { BankAccount } from '../api/types';

export function AccountPage() {
  const { user, refreshUser } = useAuth();
  const [banks, setBanks] = useState<BankAccount[]>([]);
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [nationalCode, setNationalCode] = useState('');
  const [email, setEmail] = useState(user?.email ?? '');
  const [bankName, setBankName] = useState('');
  const [iban, setIban] = useState('');
  const [profileMsg, setProfileMsg] = useState('');
  const [bankMsg, setBankMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [bankErr, setBankErr] = useState('');
  const [submittingProfile, setSubmittingProfile] = useState(false);
  const [submittingBank, setSubmittingBank] = useState(false);

  useEffect(() => {
    void fetchBankAccounts().then(setBanks);
  }, []);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName ?? '');
      setEmail(user.email ?? '');
    }
  }, [user]);

  async function handleProfile(e: FormEvent) {
    e.preventDefault();
    setSubmittingProfile(true);
    setProfileErr('');
    setProfileMsg('');
    try {
      await updateProfile({
        fullName: fullName.trim() || undefined,
        nationalCode: nationalCode.trim() || undefined,
        email: email.trim() || undefined,
      });
      await refreshUser();
      setProfileMsg('پروفایل ذخیره شد.');
    } catch (err) {
      setProfileErr(err instanceof ApiError ? err.message : 'خطا در ذخیره');
    } finally {
      setSubmittingProfile(false);
    }
  }

  async function handleBank(e: FormEvent) {
    e.preventDefault();
    setSubmittingBank(true);
    setBankErr('');
    setBankMsg('');
    try {
      await addBankAccount({ bankName: bankName.trim(), iban: iban.trim() });
      setBanks(await fetchBankAccounts());
      setBankName('');
      setIban('');
      setBankMsg('حساب بانکی ثبت شد. پس از تأیید مدیر قابل استفاده است.');
    } catch (err) {
      setBankErr(err instanceof ApiError ? err.message : 'خطا در ثبت شبا');
    } finally {
      setSubmittingBank(false);
    }
  }

  return (
    <PageContainer>
      <PageMain className="tabrizi-page">
      <PageHeader title="حساب کاربری" subtitle={user?.phone} />

      <section className="tabrizi-card">
        <h2 className="tabrizi-section-title mb-4">اطلاعات شخصی</h2>
        <form onSubmit={handleProfile} className="form-stack">
          <label>
            نام و نام خانوادگی
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </label>
          <label>
            کد ملی
            <input value={nationalCode} onChange={(e) => setNationalCode(e.target.value)} maxLength={10} />
          </label>
          <label>
            ایمیل
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" />
          </label>
          {profileMsg && <Alert variant="success">{profileMsg}</Alert>}
          {profileErr && <Alert variant="error">{profileErr}</Alert>}
          <button type="submit" className="btn-primary" disabled={submittingProfile}>
            {submittingProfile ? 'در حال ذخیره…' : 'ذخیره'}
          </button>
        </form>
      </section>

      <section className="tabrizi-card">
        <h2 className="tabrizi-section-title mb-4">حساب‌های بانکی</h2>
        {banks.length > 0 && (
          <ul className="stack compact">
            {banks.map((b) => (
              <li key={b.id} className="bank-row">
                <div>
                  <strong>{b.bankName}</strong>
                  <p className="muted small" dir="ltr">
                    {b.iban}
                  </p>
                </div>
                <span className="status-pill">{labelBankStatus(b.status)}</span>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={handleBank} className="form-stack">
          <label>
            نام بانک
            <input value={bankName} onChange={(e) => setBankName(e.target.value)} required />
          </label>
          <label>
            شماره شبا
            <input
              value={iban}
              onChange={(e) => setIban(e.target.value)}
              placeholder="IR..."
              required
              dir="ltr"
            />
          </label>
          {bankMsg && <Alert variant="success">{bankMsg}</Alert>}
          {bankErr && <Alert variant="error">{bankErr}</Alert>}
          <button type="submit" className="btn-secondary" disabled={submittingBank}>
            {submittingBank ? 'در حال ثبت…' : 'افزودن شبا'}
          </button>
        </form>
      </section>
      </PageMain>
    </PageContainer>
  );
}
