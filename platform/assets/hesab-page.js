(function () {
  var T = window.TabriziAuth;
  if (!T) return;

  window.tabriziSaveProfile = async function () {
    var nameEl = document.getElementById('profile-fullname-input');
    if (!nameEl) return;
    try {
      await T.updateProfile({ fullName: nameEl.value.trim() });
      window.alert('پروفایل ذخیره شد.');
      await T.fetchMe();
      T.applyUserToPage(T.getStoredUser());
    } catch (e) {
      window.alert(e.message || 'خطا');
    }
  };

  window.tabriziAddBankAccount = async function () {
    var bank = document.getElementById('bank-name-input');
    var iban = document.getElementById('bank-iban-input');
    if (!bank || !iban) return;
    try {
      await T.addBankAccount({
        bankName: bank.value.trim(),
        iban: iban.value.trim(),
      });
      window.alert('حساب ثبت شد. پس از تأیید مدیر برای برداشت قابل استفاده است.');
      iban.value = '';
    } catch (e) {
      window.alert(e.message || 'خطا');
    }
  };

  document.addEventListener('DOMContentLoaded', async function () {
    var user = await T.requireAuth('vorod.html?next=hesab.html');
    if (!user) return;
    try {
      user = (await T.fetchMe()) || user;
    } catch (e) {}
    T.applyUserToPage(user);
    await T.refreshWallet();
  });
})();
