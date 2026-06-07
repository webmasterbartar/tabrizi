/**
 * کلاینت API طلای تبریزی — ورود ساده (بدون OTP) + JWT
 */
(function (global) {
  var STORAGE_ACCESS = 'tabrizi_access_token';
  var STORAGE_REFRESH = 'tabrizi_refresh_token';
  var STORAGE_USER = 'tabrizi_user';

  function getApiBase() {
    if (typeof global.TABRIZI_API_BASE === 'string' && global.TABRIZI_API_BASE) {
      return global.TABRIZI_API_BASE.replace(/\/$/, '');
    }
    if (typeof location !== 'undefined' && location.protocol.startsWith('http')) {
      return location.origin + '/api/v1';
    }
    return 'http://127.0.0.1:3000/api/v1';
  }

  function toEnglishDigits(value) {
    var s = String(value || '');
    var persian = '۰۱۲۳۴۵۶۷۸۹';
    var arabic = '٠١٢٣٤٥٦٧٨٩';
    return s
      .replace(/[۰-۹]/g, function (ch) {
        var i = persian.indexOf(ch);
        return i >= 0 ? String(i) : ch;
      })
      .replace(/[٠-٩]/g, function (ch) {
        var i = arabic.indexOf(ch);
        return i >= 0 ? String(i) : ch;
      });
  }

  function normalizePhone(raw) {
    var digits = toEnglishDigits(raw).replace(/[^\d]/g, '');
    if (digits.indexOf('98') === 0 && digits.length === 12) {
      digits = '0' + digits.slice(2);
    }
    if (digits.charAt(0) === '9' && digits.length === 10) {
      digits = '0' + digits;
    }
    if (!/^09\d{9}$/.test(digits)) {
      throw new Error('شماره موبایل معتبر نیست');
    }
    return digits;
  }

  function formatPhoneFa(phone) {
    var d = normalizePhone(phone);
    return (
      '۰' +
      d
        .slice(1)
        .replace(/\d/g, function (n) {
          return '۰۱۲۳۴۵۶۷۸۹'[Number(n)];
        })
        .replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3')
    );
  }

  function getAccessToken() {
    try {
      return localStorage.getItem(STORAGE_ACCESS) || '';
    } catch (e) {
      return '';
    }
  }

  function getRefreshToken() {
    try {
      return localStorage.getItem(STORAGE_REFRESH) || '';
    } catch (e) {
      return '';
    }
  }

  function getStoredUser() {
    try {
      var raw = localStorage.getItem(STORAGE_USER);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveSession(data) {
    localStorage.setItem(STORAGE_ACCESS, data.accessToken);
    localStorage.setItem(STORAGE_REFRESH, data.refreshToken);
    if (data.user) {
      localStorage.setItem(STORAGE_USER, JSON.stringify(data.user));
    }
  }

  function clearSession() {
    localStorage.removeItem(STORAGE_ACCESS);
    localStorage.removeItem(STORAGE_REFRESH);
    localStorage.removeItem(STORAGE_USER);
  }

  function isLoggedIn() {
    return !!getAccessToken();
  }

  /** متن خطای JSON در پاسخ‌های Nest (پیام آرایه، رشته، یا آبجکت class-validator) */
  function formatServerErrorMessage(status, json) {
    try {
      if (!json || typeof json !== 'object') {
        return 'خطا در ارتباط با سرور (' + status + ')';
      }
      var m = json.message;
      if (typeof m === 'string' && m.trim()) return m.trim();
      if (Array.isArray(m) && m.length) {
        var parts = [];
        for (var i = 0; i < m.length; i++) {
          var row = m[i];
          if (typeof row === 'string' && row.trim()) {
            parts.push(row.trim());
            continue;
          }
          if (row && typeof row === 'object') {
            var c = row.constraints;
            if (c && typeof c === 'object') {
              for (var k in c) {
                if (Object.prototype.hasOwnProperty.call(c, k) && c[k]) parts.push(String(c[k]));
              }
              continue;
            }
            if (row.message && typeof row.message === 'string') {
              parts.push(row.message.trim());
              continue;
            }
          }
        }
        return parts.filter(Boolean).join('؛ ') || 'خطا در ارتباط با سرور (' + status + ')';
      }
      if (typeof json.error === 'string' && json.error.trim()) return json.error.trim();
      var em = json.error && json.error.message;
      if (typeof em === 'string' && em.trim()) return em.trim();
    } catch (e) {
      /* ignore */
    }
    return 'خطا در ارتباط با سرور (' + status + ')';
  }

  async function apiFetch(path, options) {
    var opts = options || {};
    var headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    var token = getAccessToken();
    if (token && !opts.skipAuth) {
      headers.Authorization = 'Bearer ' + token;
    }
    var res = await fetch(getApiBase() + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      credentials: 'omit',
    });
    var text = await res.text();
    var json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch (e) {
      json = null;
    }
    if (!res.ok) {
      var msg = formatServerErrorMessage(res.status, json);
      var err = new Error(msg);
      err.status = res.status;
      err.body = json;
      throw err;
    }
    return json;
  }

  async function loginWithPhone(phoneRaw) {
    var phone = normalizePhone(phoneRaw);
    var data = await apiFetch('/auth/login', {
      method: 'POST',
      body: { phone: phone },
      skipAuth: true,
    });
    saveSession(data);
    return data;
  }

  async function fetchMe() {
    var user = await apiFetch('/auth/me', { method: 'GET' });
    localStorage.setItem(STORAGE_USER, JSON.stringify(user));
    return user;
  }

  async function logout() {
    var refresh = getRefreshToken();
    try {
      if (refresh) {
        await apiFetch('/auth/logout', {
          method: 'POST',
          body: { refreshToken: refresh },
          skipAuth: true,
        });
      }
    } catch (e) {
      /* حتی اگر سرور در دسترس نبود، سشن محلی پاک می‌شود */
    }
    clearSession();
    location.href = 'vorod.html';
  }

  function redirectIfLoggedIn(target) {
    if (isLoggedIn()) {
      location.href = target || 'hesab.html';
      return true;
    }
    return false;
  }

  function buildLoginRedirect(loginUrl, nextPage) {
    var base = (loginUrl || 'vorod.html').split('?')[0];
    var page =
      nextPage ||
      location.pathname.split('/').pop() ||
      'hesab.html';
    return base + '?next=' + encodeURIComponent(page);
  }

  /** اگر refresh معتبر باشد توکن دسترسی را تجدید می‌کند (بدون پاک کردن سشن) */
  async function refreshSessionSilently() {
    var rt = getRefreshToken();
    if (!rt) return false;
    try {
      var data = await apiFetch('/auth/refresh', {
        method: 'POST',
        body: { refreshToken: rt },
        skipAuth: true,
      });
      if (data && data.accessToken) {
        saveSession(data);
        return true;
      }
    } catch (err) {
      /* ignore */
    }
    return false;
  }

  async function requireAuth(loginUrl, nextPage) {
    if (!isLoggedIn()) {
      var recovered = await refreshSessionSilently();
      if (!recovered) {
        location.href = buildLoginRedirect(loginUrl, nextPage);
        return null;
      }
    }
    try {
      return await fetchMe();
    } catch (e) {
      var status = e && e.status;
      if ((status === 401 || status === 403) && getRefreshToken()) {
        var ok = await refreshSessionSilently();
        if (ok) {
          try {
            return await fetchMe();
          } catch (e2) {
            /* همچنان نشست نامعتبر */
          }
        }
      }
      clearSession();
      location.href = buildLoginRedirect(loginUrl, nextPage);
      return null;
    }
  }

  function applyUserToPage(user) {
    if (!user) return;
    var name = user.fullName || user.username || 'کاربر طلای تبریزی';
    var phoneFa = user.phone ? formatPhoneFa(user.phone) : '';
    var sub = phoneFa;
    if (user.username) sub += (sub ? ' · ' : '') + user.username;
    if (user.email) sub += (sub ? ' · ' : '') + user.email;

    var map = {
      'profile-display-name': name,
      'menu-user-name': name,
      'profile-subline': sub || phoneFa,
      'profile-phone-value': phoneFa,
      'profile-fullname-value': name,
    };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = map[id];
    });
    syncAdminLinksVisibility(user);
  }

  function getNextFromQuery() {
    try {
      var p = new URLSearchParams(location.search);
      var n = p.get('next');
      if (n) {
        n = String(n).split('?')[0];
        if (/^[a-z0-9_.-]+\.html$/i.test(n)) return n;
      }
    } catch (e) {}
    return 'hesab.html';
  }

  function formatNumberFa(num, fractionDigits) {
    var n = Number(num);
    if (!Number.isFinite(n)) return '۰';
    var opts = { useGrouping: true };
    if (fractionDigits != null) {
      opts.minimumFractionDigits = fractionDigits;
      opts.maximumFractionDigits = fractionDigits;
    }
    return n.toLocaleString('fa-IR', opts);
  }

  function formatMoneyFa(rial) {
    return formatNumberFa(rial, 0);
  }

  /** هر مثقال طلای ۱۸ عیار ≈ ۴.۶۰۸۳ گرم */
  var GRAMS_PER_MESGHAL = 4.6083;

  function parseRialNumber(val) {
    return Number(toEnglishDigits(String(val || '')).replace(/[^\d.]/g, '')) || 0;
  }

  function isGoldGramInstrument(inst) {
    if (!inst) return false;
    if (inst.unit === 'COUNT') return false;
    if (inst.unitLabel && String(inst.unitLabel).indexOf('عدد') >= 0) return false;
    if (inst.category === 'GOLD' || inst.category === 'BAR') return true;
    var slug = String(inst.slug || '');
    if (/^gold-|^melted-gold|^bar-/i.test(slug)) return true;
    return inst.unit === 'GRAM';
  }

  function rialPerGramToMesghal(rialPerGram) {
    var perGram = parseRialNumber(rialPerGram);
    if (!(perGram > 0)) return 0;
    return Math.round(perGram * GRAMS_PER_MESGHAL);
  }

  function formatGoldPriceCellHtml(rialPerGram, extraClass) {
    var cls = extraClass ? ' ' + extraClass : '';
    return (
      '<div class="gold-price-cell">' +
      '<div class="gold-price-gram' +
      cls +
      '">' +
      formatMoneyFa(rialPerGram) +
      '</div>' +
      '<div class="gold-price-mesghal text-[10px] leading-tight mt-0.5 opacity-75">' +
      formatMoneyFa(rialPerGramToMesghal(rialPerGram)) +
      ' <span class="font-normal">/ مثقال</span></div>' +
      '</div>'
    );
  }

  function formatGoldPriceLine(rialPerGram) {
    return (
      formatMoneyFa(rialPerGram) +
      ' ریال / گرم · ' +
      formatMoneyFa(rialPerGramToMesghal(rialPerGram)) +
      ' ریال / مثقال'
    );
  }

  function formatGoldBuySellLine(buy, sell, inst) {
    if (!isGoldGramInstrument(inst)) {
      return (
        'خرید ' +
        formatMoneyFa(buy) +
        ' · فروش ' +
        formatMoneyFa(sell)
      );
    }
    return (
      'خرید ' +
      formatMoneyFa(buy) +
      ' (' +
      formatMoneyFa(rialPerGramToMesghal(buy)) +
      '/مثقال) · فروش ' +
      formatMoneyFa(sell) +
      ' (' +
      formatMoneyFa(rialPerGramToMesghal(sell)) +
      '/مثقال)'
    );
  }

  function fillGoldModalQuote(side, rialPerGram, showMesghal) {
    var wrap = document.getElementById('modal-' + side + '-mesghal-wrap');
    var mesEl = document.getElementById('modal-' + side + '-mesghal');
    var unitEl = document.getElementById('modal-' + side + '-unit');
    if (wrap) wrap.classList.toggle('hidden', !showMesghal);
    if (mesEl) {
      mesEl.textContent = showMesghal
        ? formatMoneyFa(rialPerGramToMesghal(rialPerGram))
        : '—';
    }
    if (unitEl) unitEl.textContent = showMesghal ? 'ریال / گرم' : 'ریال';
  }

  function applyGoldPriceModalFromRow(row) {
    if (!row || !row.dataset) return;
    var inst = {
      slug: row.getAttribute ? row.getAttribute('data-instrument-slug') : null,
      unitLabel: row.dataset.unit,
    };
    var show = isGoldGramInstrument(inst);
    var buyRial = row.dataset.buyRial || row.dataset.buy;
    var sellRial = row.dataset.sellRial || row.dataset.sell;
    fillGoldModalQuote('buy', buyRial, show);
    fillGoldModalQuote('sell', sellRial, show);
  }

  function formatGramFa(grams) {
    return formatNumberFa(grams, 3) + ' گرم';
  }

  function formatDateFa(iso) {
    try {
      return new Date(iso).toLocaleString('fa-IR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (e) {
      return '';
    }
  }

  async function fetchWallet() {
    return apiFetch('/wallet', { method: 'GET' });
  }

  async function fetchWalletTransactions(limit) {
    var q = limit ? '?limit=' + encodeURIComponent(String(limit)) : '';
    return apiFetch('/wallet/transactions' + q, { method: 'GET' });
  }

  async function fetchOrders() {
    return apiFetch('/orders', { method: 'GET' });
  }

  async function depositTest(amountRial) {
    return apiFetch('/wallet/deposit-test', {
      method: 'POST',
      body: { amountRial: String(amountRial) },
    });
  }

  async function withdrawTest(amountRial) {
    return apiFetch('/wallet/withdraw-test', {
      method: 'POST',
      body: { amountRial: String(amountRial) },
    });
  }

  async function convertRialToGoldTest(amountRial) {
    return apiFetch('/wallet/convert-rial-to-gold-test', {
      method: 'POST',
      body: { amountRial: String(amountRial) },
    });
  }

  async function requestOtp(phone) {
    return apiFetch('/auth/request-otp', {
      method: 'POST',
      body: { phone: phone },
      skipAuth: true,
    });
  }

  async function verifyOtp(phone, code) {
    var data = await apiFetch('/auth/verify-otp', {
      method: 'POST',
      body: { phone: phone, code: String(code) },
      skipAuth: true,
    });
    saveSession(data);
    return data;
  }

  async function updateProfile(body) {
    return apiFetch('/auth/me', { method: 'PATCH', body: body });
  }

  async function fetchReceivingAccounts() {
    return apiFetch('/platform/receiving-accounts', {
      method: 'GET',
      skipAuth: true,
    });
  }

  async function createDeposit(payload) {
    return apiFetch('/wallet/deposit', { method: 'POST', body: payload });
  }

  async function createWithdrawal(payload) {
    return apiFetch('/wallet/withdraw', { method: 'POST', body: payload });
  }

  async function walletConvert(payload) {
    return apiFetch('/wallet/convert', { method: 'POST', body: payload });
  }

  async function fetchBankAccounts() {
    return apiFetch('/wallet/bank-accounts', { method: 'GET' });
  }

  async function addBankAccount(body) {
    return apiFetch('/wallet/bank-accounts', { method: 'POST', body: body });
  }

  async function createTransfer(body) {
    return apiFetch('/transfers', { method: 'POST', body: body });
  }

  async function fetchTransfers(limit) {
    var q = limit ? '?limit=' + encodeURIComponent(String(limit)) : '';
    return apiFetch('/transfers' + q, { method: 'GET' });
  }

  async function uploadDepositReceipt(file) {
    if (!file) throw new Error('فایل فیش انتخاب نشده است');
    var headers = {};
    var token = getAccessToken();
    if (token) headers.Authorization = 'Bearer ' + token;
    var fd = new FormData();
    fd.append('file', file);
    var res = await fetch(getApiBase() + '/files/deposit-receipt', {
      method: 'POST',
      headers: headers,
      body: fd,
      credentials: 'omit',
    });
    var text = await res.text();
    var json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch (e) {
      json = null;
    }
    if (!res.ok) {
      throw new Error(formatServerErrorMessage(res.status, json));
    }
    return json;
  }

  async function adminConfirmDeposit(id) {
    return adminFetch('/operations/deposits/' + encodeURIComponent(id) + '/confirm', {
      method: 'PATCH',
    });
  }

  async function adminRejectDeposit(id, reason) {
    return adminFetch('/operations/deposits/' + encodeURIComponent(id) + '/reject', {
      method: 'PATCH',
      body: reason ? { reason: reason } : {},
    });
  }

  async function adminConfirmWithdrawal(id) {
    return adminFetch('/operations/withdrawals/' + encodeURIComponent(id) + '/confirm', {
      method: 'PATCH',
    });
  }

  async function adminRejectWithdrawal(id) {
    return adminFetch('/operations/withdrawals/' + encodeURIComponent(id) + '/reject', {
      method: 'PATCH',
    });
  }

  async function adminConfirmConvert(id) {
    return adminFetch('/operations/converts/' + encodeURIComponent(id) + '/confirm', {
      method: 'PATCH',
    });
  }

  async function adminRejectConvert(id) {
    return adminFetch('/operations/converts/' + encodeURIComponent(id) + '/reject', {
      method: 'PATCH',
    });
  }

  async function adminVerifyBankAccount(id) {
    return adminFetch('/operations/bank-accounts/' + encodeURIComponent(id) + '/verify', {
      method: 'PATCH',
    });
  }

  async function uploadOrderReceipt(file) {
    if (!file) throw new Error('فایل فیش انتخاب نشده است');
    var headers = {};
    var token = getAccessToken();
    if (token) headers.Authorization = 'Bearer ' + token;
    var fd = new FormData();
    fd.append('file', file);
    var res = await fetch(getApiBase() + '/files/receipt', {
      method: 'POST',
      headers: headers,
      body: fd,
      credentials: 'omit',
    });
    var text = await res.text();
    var json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch (e) {
      json = null;
    }
    if (!res.ok) {
      throw new Error(formatServerErrorMessage(res.status, json));
    }
    return json;
  }

  async function createOrder(payload) {
    return apiFetch('/orders', {
      method: 'POST',
      body: payload,
    });
  }

  /** یکسان‌سازی نمایش کیف پول در همه صفحات (asli، kif، منو، …) */
  function applyWalletToPage(wallet) {
    if (!wallet) return;
    var gold = formatGramFa(wallet.balanceGoldGrams);
    var goldNum = gold.replace(/\s*گرم\s*$/, '').trim();
    var rial = formatMoneyFa(wallet.balanceRial);
    var estimated = formatMoneyFa(wallet.estimatedTotalRial);
    var sellable = formatGramFa(wallet.sellableGoldGrams);
    var reserved = formatGramFa(wallet.reservedGoldGrams);

    var byId = {
      'wallet-estimated-total': estimated,
      'wallet-gold-total': gold,
      'wallet-rial-summary': rial,
      'wallet-rial-balance': rial,
      'wallet-sellable-gold': sellable,
      'wallet-reserved-gold': reserved,
      'dash-gold-value': goldNum,
      'dash-rial-value': estimated + ' ریال',
      'dash-sidebar-gold': gold,
      'dash-sidebar-rial': 'ارزش تقریبی: ' + estimated + ' ریال',
    };
    Object.keys(byId).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = byId[id];
    });

    document.querySelectorAll('[data-wallet-bind="gold"]').forEach(function (el) {
      el.textContent = gold;
    });
    document.querySelectorAll('[data-wallet-bind="estimated"]').forEach(function (el) {
      el.textContent = estimated;
    });
    document.querySelectorAll('[data-wallet-bind="rial"]').forEach(function (el) {
      el.textContent = rial;
    });
  }

  async function refreshWallet() {
    if (!isLoggedIn()) return null;
    var wallet = await fetchWallet();
    applyWalletToPage(wallet);
    if (typeof document !== 'undefined') {
      document.dispatchEvent(
        new CustomEvent('tabrizi:wallet-updated', { detail: wallet }),
      );
    }
    return wallet;
  }

  function isAdminUser(user) {
    if (!user) user = getStoredUser();
    return user && (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN');
  }

  /** لینک‌هایی با data-tabrizi-admin-only — فقط نقش مدیر */
  function syncAdminLinksVisibility(user) {
    try {
      if (typeof document === 'undefined') return;
      var show = !!(user && isAdminUser(user));
      document.querySelectorAll('[data-tabrizi-admin-only]').forEach(function (el) {
        el.classList.toggle('hidden', !show);
      });
    } catch (err) {
      /* ignore */
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function () {
      try {
        if (isLoggedIn()) syncAdminLinksVisibility(getStoredUser());
        else syncAdminLinksVisibility(null);
      } catch (e) {
        syncAdminLinksVisibility(null);
      }
    });
  }

  async function requireAdmin() {
    var user = await requireAuth('vorod.html', 'admin.html');
    if (!user) return null;
    if (!isAdminUser(user)) {
      localStorage.setItem(
        'tabrizi_admin_denied',
        'شماره شما در ADMIN_PHONES نیست. در backend/.env شماره را اضافه کنید یا ADMIN_DEV_ANY=true بگذارید، سپس سرور را ری‌استارت و دوباره وارد شوید.',
      );
      location.href = 'vorod.html?next=admin.html&error=not_admin';
      return null;
    }
    return user;
  }

  async function adminFetch(path, options) {
    return apiFetch('/admin' + path, options || {});
  }

  async function adminDashboardStats() {
    return adminFetch('/dashboard/stats');
  }

  async function adminListUsers(search, limit) {
    var q = [];
    if (search) q.push('search=' + encodeURIComponent(search));
    if (limit) q.push('limit=' + encodeURIComponent(String(limit)));
    var suffix = q.length ? '?' + q.join('&') : '';
    return adminFetch('/users' + suffix);
  }

  async function adminGetUser(id) {
    return adminFetch('/users/' + encodeURIComponent(id));
  }

  async function adminUpdateUser(id, body) {
    return adminFetch('/users/' + encodeURIComponent(id), {
      method: 'PATCH',
      body: body,
    });
  }

  async function adminDepositUser(id, amountRial, description) {
    return adminFetch('/users/' + encodeURIComponent(id) + '/wallet/deposit', {
      method: 'POST',
      body: { amountRial: String(amountRial), description: description },
    });
  }

  async function adminListOrders(filters) {
    var q = [];
    var f = filters || {};
    if (f.status) q.push('status=' + encodeURIComponent(f.status));
    if (f.side) q.push('side=' + encodeURIComponent(f.side));
    if (f.paymentMethod) q.push('paymentMethod=' + encodeURIComponent(f.paymentMethod));
    if (f.needsAction) q.push('needsAction=true');
    if (f.hasReceipt === true) q.push('hasReceipt=true');
    if (f.hasReceipt === false) q.push('hasReceipt=false');
    if (f.search) q.push('search=' + encodeURIComponent(f.search));
    if (f.limit) q.push('limit=' + encodeURIComponent(String(f.limit)));
    var suffix = q.length ? '?' + q.join('&') : '';
    return adminFetch('/orders' + suffix);
  }

  async function adminGetOrder(id) {
    return adminFetch('/orders/' + encodeURIComponent(id));
  }

  async function adminOrderAction(id, action, body) {
    return adminFetch('/orders/' + encodeURIComponent(id) + '/' + action, {
      method: 'POST',
      body: body,
    });
  }

  async function adminOperationsStats() {
    return adminFetch('/operations/stats');
  }

  async function adminListTransfers(status, limit) {
    var q = [];
    if (status) q.push('status=' + encodeURIComponent(status));
    if (limit) q.push('limit=' + encodeURIComponent(String(limit)));
    var suffix = q.length ? '?' + q.join('&') : '';
    return adminFetch('/operations/transfers' + suffix);
  }

  async function adminSetTransferStatus(id, status) {
    return adminFetch('/operations/transfers/' + encodeURIComponent(id) + '/status', {
      method: 'PATCH',
      body: { status: status },
    });
  }

  async function adminListDeposits(status, limit) {
    var q = [];
    if (status) q.push('status=' + encodeURIComponent(status));
    if (limit) q.push('limit=' + encodeURIComponent(String(limit)));
    var suffix = q.length ? '?' + q.join('&') : '';
    return adminFetch('/operations/deposits' + suffix);
  }

  async function adminListWithdrawals(status, limit) {
    var q = [];
    if (status) q.push('status=' + encodeURIComponent(status));
    if (limit) q.push('limit=' + encodeURIComponent(String(limit)));
    var suffix = q.length ? '?' + q.join('&') : '';
    return adminFetch('/operations/withdrawals' + suffix);
  }

  async function adminListConverts(status, limit) {
    var q = [];
    if (status) q.push('status=' + encodeURIComponent(status));
    if (limit) q.push('limit=' + encodeURIComponent(String(limit)));
    var suffix = q.length ? '?' + q.join('&') : '';
    return adminFetch('/operations/converts' + suffix);
  }

  async function adminListAnnouncements() {
    return adminFetch('/announcements');
  }

  async function adminCreateAnnouncement(body) {
    return adminFetch('/announcements', { method: 'POST', body: body });
  }

  async function adminUpdateAnnouncement(id, body) {
    return adminFetch('/announcements/' + encodeURIComponent(id), {
      method: 'PATCH',
      body: body,
    });
  }

  async function adminDeleteAnnouncement(id) {
    return adminFetch('/announcements/' + encodeURIComponent(id), {
      method: 'DELETE',
    });
  }

  async function fetchAnnouncementsActive(limit) {
    var q =
      limit != null && Number(limit) > 0
        ? '?limit=' + encodeURIComponent(String(Math.min(50, Number(limit))))
        : '';
    return apiFetch('/announcements/active' + q, { method: 'GET', skipAuth: true });
  }

  async function fetchPrices() {
    return apiFetch('/prices', { method: 'GET', skipAuth: true });
  }

  async function adminListInstruments() {
    return adminFetch('/instruments');
  }

  async function adminCreateInstrument(body) {
    return adminFetch('/instruments', { method: 'POST', body: body });
  }

  async function adminUpdateInstrument(id, body) {
    return adminFetch('/instruments/' + encodeURIComponent(id), {
      method: 'PATCH',
      body: body,
    });
  }

  async function adminSetInstrumentPrice(id, body) {
    return adminFetch('/instruments/' + encodeURIComponent(id) + '/price', {
      method: 'POST',
      body: body,
    });
  }

  global.TabriziAuth = {
    getApiBase: getApiBase,
    apiFetch: apiFetch,
    normalizePhone: normalizePhone,
    toEnglishDigits: toEnglishDigits,
    formatPhoneFa: formatPhoneFa,
    formatNumberFa: formatNumberFa,
    formatMoneyFa: formatMoneyFa,
    GRAMS_PER_MESGHAL: GRAMS_PER_MESGHAL,
    parseRialNumber: parseRialNumber,
    isGoldGramInstrument: isGoldGramInstrument,
    rialPerGramToMesghal: rialPerGramToMesghal,
    formatGoldPriceCellHtml: formatGoldPriceCellHtml,
    formatGoldPriceLine: formatGoldPriceLine,
    formatGoldBuySellLine: formatGoldBuySellLine,
    applyGoldPriceModalFromRow: applyGoldPriceModalFromRow,
    fillGoldModalQuote: fillGoldModalQuote,
    formatGramFa: formatGramFa,
    formatDateFa: formatDateFa,
    loginWithPhone: loginWithPhone,
    fetchMe: fetchMe,
    fetchWallet: fetchWallet,
    fetchWalletTransactions: fetchWalletTransactions,
    fetchOrders: fetchOrders,
    depositTest: depositTest,
    withdrawTest: withdrawTest,
    convertRialToGoldTest: convertRialToGoldTest,
    requestOtp: requestOtp,
    verifyOtp: verifyOtp,
    updateProfile: updateProfile,
    fetchReceivingAccounts: fetchReceivingAccounts,
    createDeposit: createDeposit,
    createWithdrawal: createWithdrawal,
    walletConvert: walletConvert,
    fetchBankAccounts: fetchBankAccounts,
    addBankAccount: addBankAccount,
    createTransfer: createTransfer,
    fetchTransfers: fetchTransfers,
    uploadDepositReceipt: uploadDepositReceipt,
    uploadOrderReceipt: uploadOrderReceipt,
    createOrder: createOrder,
    logout: logout,
    isLoggedIn: isLoggedIn,
    getStoredUser: getStoredUser,
    redirectIfLoggedIn: redirectIfLoggedIn,
    requireAuth: requireAuth,
    applyUserToPage: applyUserToPage,
    syncAdminLinksVisibility: syncAdminLinksVisibility,
    applyWalletToPage: applyWalletToPage,
    refreshWallet: refreshWallet,
    isAdminUser: isAdminUser,
    requireAdmin: requireAdmin,
    adminDashboardStats: adminDashboardStats,
    adminListUsers: adminListUsers,
    adminGetUser: adminGetUser,
    adminUpdateUser: adminUpdateUser,
    adminDepositUser: adminDepositUser,
    adminListOrders: adminListOrders,
    adminGetOrder: adminGetOrder,
    adminOrderAction: adminOrderAction,
    adminOperationsStats: adminOperationsStats,
    adminListTransfers: adminListTransfers,
    adminSetTransferStatus: adminSetTransferStatus,
    adminListDeposits: adminListDeposits,
    adminListWithdrawals: adminListWithdrawals,
    adminListConverts: adminListConverts,
    adminConfirmDeposit: adminConfirmDeposit,
    adminRejectDeposit: adminRejectDeposit,
    adminConfirmWithdrawal: adminConfirmWithdrawal,
    adminRejectWithdrawal: adminRejectWithdrawal,
    adminConfirmConvert: adminConfirmConvert,
    adminRejectConvert: adminRejectConvert,
    adminVerifyBankAccount: adminVerifyBankAccount,
    adminListAnnouncements: adminListAnnouncements,
    adminCreateAnnouncement: adminCreateAnnouncement,
    adminUpdateAnnouncement: adminUpdateAnnouncement,
    adminDeleteAnnouncement: adminDeleteAnnouncement,
    fetchPrices: fetchPrices,
    fetchAnnouncementsActive: fetchAnnouncementsActive,
    adminListInstruments: adminListInstruments,
    adminCreateInstrument: adminCreateInstrument,
    adminUpdateInstrument: adminUpdateInstrument,
    adminSetInstrumentPrice: adminSetInstrumentPrice,
    getNextFromQuery: getNextFromQuery,
    clearSession: clearSession,
    tryRefreshSession: refreshSessionSilently,
  };
})(typeof window !== 'undefined' ? window : global);
