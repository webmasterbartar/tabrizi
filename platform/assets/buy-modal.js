(function () {
  var state = {
    mode: 'buy',
    step: 1,
    product: 'طلای ۱۸ عیار',
    instrumentSlug: 'gold-18',
    unit: '۱ گرم',
    price: 42850000,
    grams: 2.5,
    payment: 'کیف پول ریالی',
    destination: null,
    maxGrams: 10,
    maxApprovedBy: 'کارفرما',
    receiptFileName: '',
    receiptFile: null,
    walletRial: null,
    lastTrackingCode: ''
  };

  var paymentDestinations = [
    { bank: 'بانک ملی', owner: 'طلای تبریزی', card: '۶۰۳۷-۹۹۷۵-۱۲۳۴-۴۵۶۷', account: '۰۱۰۸۷۶۵۴۳۲۰۰۹', iban: 'IR۷۴۰۱۷۰۰۰۰۰۰۰۱۰۸۷۶۵۴۳۲۰۰۹' },
    { bank: 'بانک ملت', owner: 'طلای تبریزی', card: '۶۱۰۴-۳۳۷۸-۲۳۴۵-۶۷۸۹', account: '۲۷۶۵۴۳۲۱۰۹', iban: 'IR۲۲۰۱۲۰۰۰۰۰۰۰۲۷۶۵۴۳۲۱۰۹' },
    { bank: 'بانک سامان', owner: 'طلای تبریزی', card: '۶۲۱۹-۸۶۱۹-۳۴۵۶-۷۸۹۰', account: '۸۰۰۱۲۳۴۵۶۷۸۹', iban: 'IR۶۸۰۵۶۰۰۰۰۰۰۰۸۰۰۱۲۳۴۵۶۷۸۹' },
    { bank: 'بانک پاسارگاد', owner: 'طلای تبریزی', card: '۵۰۲۲-۲۹۱۱-۴۵۶۷-۸۹۰۱', account: '۱۱۲۲۳۳۴۴۵۵۶۶', iban: 'IR۵۷۰۵۷۰۰۰۰۰۰۰۱۱۲۲۳۳۴۴۵۵۶۶' }
  ];

  var tradableProducts = [
    { slug: 'gold-18', name: 'طلای ۱۸ عیار', unit: '۱ گرم', buy: 42850000, sell: 42900000 },
    { slug: 'gold-24', name: 'طلای ۲۴ عیار', unit: '۱ گرم', buy: 57130000, sell: 57200000 },
    { slug: 'melted-gold', name: 'طلای آب‌شده', unit: '۱ گرم', buy: 42780000, sell: 42840000 },
    { slug: 'coin-emami', name: 'سکه امامی', unit: '۱ عدد', buy: 512000000, sell: 514500000 },
    { slug: 'coin-half', name: 'نیم سکه', unit: '۱ عدد', buy: 286000000, sell: 288000000 },
    { slug: 'coin-quarter', name: 'ربع سکه', unit: '۱ عدد', buy: 176000000, sell: 178000000 }
  ];

  /** از سرور بارگذاری می‌شود تا قیمت/محصول با پنل ادمین هماهنگ باشد */
  async function refreshTradableProductsFromServer() {
    var T = window.TabriziAuth;
    if (!T || typeof T.fetchPrices !== 'function') return false;
    try {
      var list = await T.fetchPrices();
      if (!Array.isArray(list) || !list.length) return false;
      var next = [];
      for (var i = 0; i < list.length; i += 1) {
        var it = list[i];
        if (!it || !it.price || !it.slug) continue;
        var buy = Number(String(it.price.buy).replace(/[^\d.]/g, ''));
        var sell = Number(String(it.price.sell).replace(/[^\d.]/g, ''));
        if (!(buy > 0) || !(sell > 0)) continue;
        var unitLabel = it.unit === 'COUNT' ? '۱ عدد' : '۱ گرم';
        next.push({
          slug: it.slug,
          name: it.nameFa,
          unit: unitLabel,
          buy: buy,
          sell: sell
        });
      }
      if (next.length) {
        tradableProducts = next;
        return true;
      }
    } catch (e) {
      console.warn('tabrizi prices', e);
    }
    return false;
  }

  function getProductBySlug(slug) {
    if (!slug) return null;
    for (var i = 0; i < tradableProducts.length; i += 1) {
      if (tradableProducts[i].slug === slug) return tradableProducts[i];
    }
    return null;
  }

  function toEn(value) {
    return String(value || '')
      .replace(/[۰-۹]/g, function (digit) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit); })
      .replace(/[٠-٩]/g, function (digit) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(digit); });
  }

  function toFa(value) {
    return String(value).replace(/\d/g, function (digit) { return '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]; });
  }

  function parseMoney(value) {
    return Number(toEn(value).replace(/[^\d.]/g, '')) || 0;
  }

  function formatMoney(value) {
    return toFa(Math.round(value).toLocaleString('en-US'));
  }

  function formatDecimal(value) {
    return toFa((Math.round(value * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }));
  }

  function getProductByName(name) {
    return tradableProducts.filter(function (item) { return item.name === name; })[0] || tradableProducts[0];
  }

  function applySelectedProduct(item) {
    if (!item) return;
    state.product = item.name;
    state.instrumentSlug = item.slug;
    state.unit = item.unit;
    state.price = state.mode === 'sell' ? item.sell : item.buy;
  }

  function priceUnitSuffix() {
    return (state.unit || '').indexOf('عدد') > -1 ? 'عدد' : 'گرم';
  }

  function ensureProductOption(config) {
    config = config || {};
    if (config.slug) {
      var bySlug = getProductBySlug(config.slug);
      if (bySlug) {
        applySelectedProduct(bySlug);
        return;
      }
    }
    var productName = config.product || state.product;
    var exists = tradableProducts.some(function (item) { return item.name === productName; });
    if (!exists) {
      var price = parseMoney(config.price || config.buy || config.sell || state.price) || state.price;
      var slug = config.slug || ('custom-' + String(productName).replace(/\s+/g, '-').slice(0, 40));
      tradableProducts.push({
        slug: slug,
        name: productName,
        unit: config.unit || state.unit || '۱ گرم',
        buy: price,
        sell: price
      });
    }
  }

  function productOptionsHtml() {
    return tradableProducts.map(function (item) {
      return '<option value="' + item.name + '" data-slug="' + item.slug + '">' + item.name + '</option>';
    }).join('');
  }

  async function refreshPaymentDestinationsFromApi() {
    var T = window.TabriziAuth;
    if (!T || !T.fetchReceivingAccounts) return;
    try {
      var list = await T.fetchReceivingAccounts();
      if (Array.isArray(list) && list.length) {
        paymentDestinations = list.map(function (a) {
          return {
            id: a.id,
            bank: a.bankName,
            owner: a.ownerName,
            card: a.cardNumber || '—',
            account: a.accountNo || '—',
            iban: a.iban,
          };
        });
      }
    } catch (e) {
      console.warn('receiving accounts', e);
    }
  }

  function nextPaymentDestination() {
    if (!paymentDestinations.length) return null;
    var key = 'gbm-payment-destination-index';
    var current = Number(localStorage.getItem(key) || '-1');
    var next = (current + 1) % paymentDestinations.length;
    localStorage.setItem(key, String(next));
    return paymentDestinations[next];
  }

  function needsPaymentDestination() {
    return state.mode === 'buy' && state.payment !== 'کیف پول ریالی';
  }

  function isCountUnit() {
    return (state.unit || '').indexOf('عدد') > -1;
  }

  function quantityUnitLabel() {
    return isCountUnit() ? 'عدد' : 'گرم';
  }

  function orderTotalRial() {
    return Math.round(state.grams * state.price);
  }

  async function ensureLoggedIn() {
    var T = window.TabriziAuth;
    if (!T) {
      window.alert('لطفاً ابتدا وارد حساب شوید.');
      location.href = 'vorod.html?next=' + encodeURIComponent(location.pathname.split('/').pop() || 'asli.html');
      return false;
    }
    if (!T.isLoggedIn || !T.isLoggedIn()) {
      var ok = T.tryRefreshSession && (await T.tryRefreshSession());
      if (!ok) {
        location.href = 'vorod.html?next=' + encodeURIComponent(location.pathname.split('/').pop() || 'asli.html');
        return false;
      }
    }
    return true;
  }

  async function loadWalletSnapshot() {
    var T = window.TabriziAuth;
    if (!T || !T.fetchWallet) return;
    try {
      var w = await T.fetchWallet();
      state.walletRial = w && w.balanceRial != null ? Number(String(w.balanceRial).replace(/[^\d.]/g, '')) : null;
    } catch (e) {
      state.walletRial = null;
    }
  }

  function validateStep(step) {
    if (step === 1) {
      if (!(state.price > 0)) {
        window.alert('قیمت محصول در دسترس نیست. چند ثانیه صبر کنید یا صفحه را رفرش کنید.');
        return false;
      }
      if (!(state.grams > 0)) {
        window.alert('مقدار معامله را وارد کنید.');
        return false;
      }
      return true;
    }
    if (step === 2) {
      if (state.mode === 'buy' && state.payment === 'کیف پول ریالی') {
        var total = orderTotalRial();
        if (state.walletRial != null && state.walletRial < total) {
          window.alert(
            'موجودی کیف پول (' +
              formatMoney(state.walletRial) +
              ' ریال) برای این خرید (' +
              formatMoney(total) +
              ' ریال) کافی نیست. از صفحه کیف پول «واریز تستی» انجام دهید.'
          );
          return false;
        }
      }
      if (needsPaymentDestination()) {
        if (!state.destination) state.destination = nextPaymentDestination();
        if (!state.receiptFile) {
          window.alert('لطفاً فیش پرداخت را در همین مرحله انتخاب کنید.');
          return false;
        }
      }
      return true;
    }
    return true;
  }

  function exceedsTransactionMax() {
    return state.maxGrams > 0 && state.grams > state.maxGrams;
  }

  function ensureModal() {
    if (document.getElementById('global-buy-modal')) return;

    var style = document.createElement('style');
    style.textContent = [
      ':root{--gbm-surface:var(--surface,#ffffff);--gbm-surface-low:var(--surface-low,#f7f7f7);--gbm-surface-high:var(--surface-high,rgba(0,0,0,.05));--gbm-text:var(--text,#111111);--gbm-muted:var(--text-muted,rgba(17,17,17,.58));--gbm-border:var(--border,rgba(0,0,0,.09));--gbm-primary:var(--primary-local,var(--primary,#C9A84C));--gbm-shadow:0 22px 70px rgba(0,0,0,.18)}',
      'html.dark{--gbm-surface:var(--surface,#1A1A1A);--gbm-surface-low:var(--surface-low,#161616);--gbm-surface-high:var(--surface-high,#252525);--gbm-text:var(--text,#F0EDE6);--gbm-muted:var(--text-muted,#A89E8C);--gbm-border:var(--border,rgba(255,255,255,.08));--gbm-shadow:0 24px 80px rgba(0,0,0,.48)}',
      '#global-buy-modal[data-gbm-mode="sell"]{--gbm-primary:var(--sell-local,var(--sell,#AA1E1E))}',
      '#global-buy-modal>section{background:var(--gbm-surface)!important;border-color:var(--gbm-border)!important;color:var(--gbm-text)!important;box-shadow:var(--gbm-shadow)!important}',
      '#global-buy-modal [class*="bg-[#f7f7f7]"],#global-buy-modal [class*="bg-black/5"]{background:var(--gbm-surface-low)!important}',
      '#global-buy-modal [class*="border-black"],#global-buy-modal .gbm-payment{border-color:var(--gbm-border)!important}',
      '#global-buy-modal [class*="text-black/"],#global-buy-modal p,#global-buy-modal label,#global-buy-modal .gbm-step{color:var(--gbm-muted)!important}',
      '#global-buy-modal [class*="text-[#111]"],#global-buy-modal h2,#global-buy-modal h3,#global-buy-modal b,#global-buy-modal .font-black,#global-buy-modal .font-bold{color:var(--gbm-text)!important}',
      '#global-buy-modal [class*="text-[#C9A84C]"],#global-buy-modal #gbm-unit,#global-buy-modal #gbm-summary-total,#global-buy-modal #gbm-price-label{color:var(--gbm-primary)!important}',
      '#global-buy-modal .gbm-input{width:100%;border-radius:1rem;border:1px solid var(--gbm-border)!important;background:var(--gbm-surface-low)!important;color:var(--gbm-text)!important;padding:.9rem 1rem;font-weight:800;outline:none}',
      '#global-buy-modal .gbm-input:focus{border-color:color-mix(in srgb,var(--gbm-primary) 55%,transparent)!important;box-shadow:0 0 0 3px color-mix(in srgb,var(--gbm-primary) 14%,transparent)}',
      '#global-buy-modal .gbm-chip{flex-shrink:0;border-radius:1rem;border:1px solid var(--gbm-border)!important;background:var(--gbm-surface-low)!important;color:var(--gbm-muted)!important;padding:.65rem 1rem;font-size:.8rem;font-weight:700}',
      '#global-buy-modal .gbm-chip.active,#global-buy-modal .gbm-payment.active,#global-buy-modal .gbm-step.active{border-color:color-mix(in srgb,var(--gbm-primary) 42%,transparent)!important;background:color-mix(in srgb,var(--gbm-primary) 14%,var(--gbm-surface))!important;color:var(--gbm-text)!important}',
      '#global-buy-modal .gbm-step{background:var(--gbm-surface-low)!important;color:var(--gbm-muted)!important}',
      '#global-buy-modal #gbm-next{background:var(--gbm-primary)!important;color:#111111!important}',
      '#global-buy-modal #gbm-prev{border-color:var(--gbm-border)!important;color:var(--gbm-text)!important;background:transparent!important}',
      '#global-buy-modal [class*="bg-black/10"]{background:var(--gbm-surface-high)!important}',
      '#global-buy-modal .gbm-file-input{position:absolute;inset:0;opacity:0;cursor:pointer}'
    ].join('\n');
    document.head.appendChild(style);

    var wrapper = document.createElement('div');
    wrapper.id = 'global-buy-modal';
    wrapper.className = 'hidden fixed inset-0 z-[95] items-end md:items-center justify-center px-4 md:px-8';
    wrapper.innerHTML = ''
      + '<button type="button" data-gbm-close class="absolute inset-0 bg-black/55 backdrop-blur-sm" aria-label="بستن خرید"></button>'
      + '<section class="relative w-full max-w-lg md:max-w-3xl max-h-[88dvh] overflow-hidden rounded-t-[28px] md:rounded-[28px] bg-white border border-black/10 shadow-2xl">'
      + '<div class="flex justify-center pt-3 md:hidden"><span class="w-12 h-1.5 rounded-full bg-black/10"></span></div>'
      + '<div class="p-5 md:p-6 overflow-y-auto max-h-[86dvh]">'
      + '<div class="flex items-start justify-between gap-4 mb-5"><div><h2 id="gbm-title" class="text-xl md:text-2xl font-black text-[#111]">خرید طلا</h2><p class="text-xs text-black/55 mt-1"><span id="gbm-price-caption">قیمت لحظه‌ای</span>: <span id="gbm-price-label" class="font-bold text-[#111]"></span></p></div><button type="button" data-gbm-close class="w-10 h-10 rounded-full flex items-center justify-center bg-black/5 text-[#111]"><span class="material-symbols-outlined">close</span></button></div>'
      + '<div class="grid grid-cols-3 gap-2 mb-6"><div class="gbm-step rounded-2xl p-3 text-center text-xs font-bold" data-gbm-dot="1">۱. مقدار</div><div class="gbm-step rounded-2xl p-3 text-center text-xs font-bold" data-gbm-dot="2">۲. پرداخت</div><div class="gbm-step rounded-2xl p-3 text-center text-xs font-bold" data-gbm-dot="3">۳. تأیید</div></div>'
      + '<div class="gbm-panel" data-gbm-panel="1"><div class="rounded-2xl bg-[#f7f7f7] border border-black/5 p-4 mb-5"><div class="grid md:grid-cols-[1fr_auto] gap-3 items-end"><label class="block"><span class="text-xs text-black/50 mb-1 block">محصول</span><select id="gbm-product-select" class="gbm-input"></select></label><div class="md:text-left"><p class="text-xs text-black/50">واحد معامله</p><p id="gbm-unit" class="font-bold text-[#C9A84C] mt-1"></p></div></div></div><div class="grid grid-cols-1 md:grid-cols-2 gap-3"><label class="block"><span id="gbm-amount-label" class="text-xs font-bold text-black/55 mb-1 block">مقدار به گرم</span><input id="gbm-grams-input" class="gbm-input" inputmode="decimal"></label><label class="block"><span class="text-xs font-bold text-black/55 mb-1 block">مبلغ ریالی</span><input id="gbm-money-input" class="gbm-input" inputmode="numeric"></label></div><p class="text-xs text-black/45 mt-3 leading-6">هر کدام را تغییر بدهی، مقدار دیگر خودکار محاسبه می‌شود.</p><div id="gbm-max-box" class="rounded-2xl p-4 mt-4 border" style="background:rgba(201,168,76,.08);border-color:var(--gbm-border)"><div class="flex items-start gap-3"><span class="material-symbols-outlined" style="color:var(--gbm-primary)">verified_user</span><div><b class="block text-sm">سقف معامله تایید شده</b><p id="gbm-max-text" class="text-xs leading-6 mt-1"></p><p id="gbm-max-warning" class="hidden text-xs leading-6 mt-2" style="color:var(--sell-local,var(--sell,#AA1E1E))">مقدار وارد شده بالاتر از سقف فعلی است و برای تایید کارفرما ارسال می‌شود.</p></div></div></div><div class="flex gap-2 overflow-x-auto mt-5 pb-1"><button type="button" class="gbm-chip" data-gbm-amount="0.5">۰.۵</button><button type="button" class="gbm-chip" data-gbm-amount="1">۱</button><button type="button" class="gbm-chip" data-gbm-amount="2.5">۲.۵</button><button type="button" class="gbm-chip" data-gbm-amount="5">۵</button><button type="button" class="gbm-chip" data-gbm-amount="10">۱۰</button></div></div>'
      + '<div class="gbm-panel hidden" data-gbm-panel="2"><h3 class="text-lg font-black text-[#111] mb-4">روش پرداخت را انتخاب کنید</h3><div class="space-y-3"><button type="button" class="gbm-payment w-full rounded-2xl p-4 flex items-center justify-between border text-right" data-gbm-payment="کیف پول ریالی"><span class="flex items-center gap-3"><span class="material-symbols-outlined">account_balance_wallet</span>کیف پول ریالی</span><span class="material-symbols-outlined gbm-payment-icon">radio_button_checked</span></button><button type="button" class="gbm-payment w-full rounded-2xl p-4 flex items-center justify-between border text-right" data-gbm-payment="پرداخت امروزی"><span class="flex items-center gap-3"><span class="material-symbols-outlined">today</span><span><span class="block">پرداخت امروزی</span><span class="block text-xs font-medium mt-1">تسویه و ثبت پرداخت در همین روز کاری</span></span></span><span class="material-symbols-outlined gbm-payment-icon">radio_button_unchecked</span></button><button type="button" class="gbm-payment w-full rounded-2xl p-4 flex items-center justify-between border text-right" data-gbm-payment="پرداخت فردایی"><span class="flex items-center gap-3"><span class="material-symbols-outlined">event_upcoming</span><span><span class="block">پرداخت فردایی</span><span class="block text-xs font-medium mt-1">ثبت سفارش امروز و تسویه در روز کاری بعد</span></span></span><span class="material-symbols-outlined gbm-payment-icon">radio_button_unchecked</span></button><button type="button" class="gbm-payment w-full rounded-2xl p-4 flex items-center justify-between border text-right" data-gbm-payment="کارتخوان با کد ملی"><span class="flex items-center gap-3"><span class="material-symbols-outlined">point_of_sale</span>کارتخوان با کد ملی</span><span class="material-symbols-outlined gbm-payment-icon">radio_button_unchecked</span></button><button type="button" class="gbm-payment w-full rounded-2xl p-4 flex items-center justify-between border text-right" data-gbm-payment="واریز بانکی"><span class="flex items-center gap-3"><span class="material-symbols-outlined">account_balance</span>واریز بانکی</span><span class="material-symbols-outlined gbm-payment-icon">radio_button_unchecked</span></button></div><div id="gbm-payment-destination" class="hidden mt-4 rounded-2xl p-4 border" style="background:rgba(201,168,76,.08);border-color:var(--gbm-border)"><div class="flex items-start gap-3"><span class="material-symbols-outlined" style="color:var(--gbm-primary)">receipt_long</span><div class="min-w-0 flex-1"><b class="block text-sm">مقصد پرداخت این سفارش</b><p class="text-xs leading-6 mt-1">برای تفکیک حسابداری، این شماره‌ها برای هر سفارش به‌صورت چرخشی تغییر می‌کنند.</p><div class="grid md:grid-cols-2 gap-2 mt-3 text-xs"><div class="rounded-xl p-3" style="background:var(--gbm-surface);border:1px solid var(--gbm-border)"><span>بانک</span><b id="gbm-destination-bank" class="block mt-1"></b></div><div class="rounded-xl p-3" style="background:var(--gbm-surface);border:1px solid var(--gbm-border)"><span>شماره کارت</span><b id="gbm-destination-card" class="block mt-1" dir="ltr"></b></div><div class="rounded-xl p-3" style="background:var(--gbm-surface);border:1px solid var(--gbm-border)"><span>شماره حساب</span><b id="gbm-destination-account" class="block mt-1" dir="ltr"></b></div><div class="rounded-xl p-3" style="background:var(--gbm-surface);border:1px solid var(--gbm-border)"><span>شماره شبا</span><b id="gbm-destination-iban" class="block mt-1" dir="ltr"></b></div></div></div></div></div></div>'
      + '<div id="gbm-receipt-upload" class="hidden mt-4 rounded-2xl p-4 border" style="background:var(--gbm-surface-low);border-color:var(--gbm-border)"><div class="flex items-start gap-3"><span class="material-symbols-outlined" style="color:var(--gbm-primary)">upload_file</span><div class="min-w-0 flex-1"><b class="block text-sm">ارسال فیش پرداخت</b><p class="text-xs leading-6 mt-1">بعد از واریز، تصویر فیش را بارگذاری کنید تا در پنل مدیریت بررسی و تایید شود.</p><label class="relative mt-3 min-h-[76px] rounded-2xl border border-dashed flex flex-col items-center justify-center text-center px-4" style="border-color:var(--gbm-border);background:var(--gbm-surface)"><input id="gbm-receipt-input" class="gbm-file-input" type="file" accept="image/*,.pdf"><span class="material-symbols-outlined mb-1" style="color:var(--gbm-primary)">cloud_upload</span><span id="gbm-receipt-label" class="text-xs font-bold">انتخاب تصویر یا PDF فیش</span></label><p id="gbm-receipt-status" class="text-xs leading-6 mt-2">وضعیت: در انتظار ارسال فیش</p></div></div></div>'
      + '<div class="gbm-panel hidden" data-gbm-panel="3"><h3 id="gbm-confirm-title" class="text-lg font-black text-[#111] mb-4">تأیید سفارش</h3><div class="rounded-2xl border border-black/8 bg-[#f7f7f7] p-4 space-y-4"><div class="flex justify-between"><span class="text-black/55">محصول</span><b id="gbm-summary-product"></b></div><div class="flex justify-between"><span class="text-black/55">مقدار</span><b id="gbm-summary-grams"></b></div><div class="flex justify-between"><span class="text-black/55">سقف تایید شده</span><b id="gbm-summary-max"></b></div><div id="gbm-summary-approval-row" class="hidden rounded-2xl p-3 text-sm font-bold" style="background:rgba(170,30,30,.10);color:var(--sell-local,var(--sell,#AA1E1E));border:1px solid rgba(170,30,30,.18)">این معامله بیشتر از سقف فعلی است و بعد از ثبت، برای تایید کارفرما ارسال می‌شود.</div><div class="flex justify-between"><span id="gbm-payment-summary-label" class="text-black/55">روش پرداخت</span><b id="gbm-summary-payment"></b></div><div id="gbm-summary-destination-row" class="hidden rounded-2xl p-3 space-y-2" style="background:rgba(201,168,76,.08);border:1px solid var(--gbm-border)"><div class="flex justify-between gap-3"><span class="text-black/55">بانک مقصد</span><b id="gbm-summary-destination-bank"></b></div><div class="flex justify-between gap-3"><span class="text-black/55">شماره کارت</span><b id="gbm-summary-destination-card" dir="ltr"></b></div><div class="flex justify-between gap-3"><span class="text-black/55">شماره حساب</span><b id="gbm-summary-destination-account" dir="ltr"></b></div><div class="flex justify-between gap-3"><span class="text-black/55">شماره شبا</span><b id="gbm-summary-destination-iban" dir="ltr"></b></div></div><div class="h-px bg-black/10"></div><div class="flex justify-between items-end"><span id="gbm-total-label" class="text-black/55">مبلغ کل</span><b class="text-xl text-[#C9A84C]"><span id="gbm-summary-total"></span> ریال</b></div></div><label class="flex items-start gap-3 mt-4 text-sm text-black/60 leading-6"><input id="gbm-terms" type="checkbox" class="mt-1 accent-[#C9A84C]"><span id="gbm-terms-label">شرایط و قوانین خرید را مطالعه کرده و می‌پذیرم.</span></label></div>'
      + '<div id="gbm-receipt-summary" class="hidden mt-4 rounded-2xl p-4 border" style="background:rgba(201,168,76,.08);border-color:var(--gbm-border)"><div class="flex items-start gap-3"><span class="material-symbols-outlined" style="color:var(--gbm-primary)">fact_check</span><div><b class="block text-sm">فیش پرداخت</b><p id="gbm-summary-receipt-name" class="text-xs leading-6 mt-1"></p><p class="text-xs leading-6 mt-1">وضعیت بعد از ارسال: در انتظار تایید پنل مدیریت</p></div></div></div>'
      + '<div id="gbm-wallet-hint" class="hidden mt-4 rounded-2xl p-4 border text-xs" style="background:rgba(26,120,67,.08);border-color:var(--gbm-border)"><b class="block text-sm">موجودی کیف پول ریالی</b><p id="gbm-wallet-hint-text" class="mt-2 leading-6"></p></div>'
      + '<div id="gbm-success" class="hidden text-center py-8"><div class="w-20 h-20 mx-auto rounded-full flex items-center justify-center mb-5" style="background:rgba(26,120,67,.12);color:#1A7843"><span class="material-symbols-outlined icon-fill" style="font-size:3rem">check_circle</span></div><h3 id="gbm-success-title" class="text-2xl font-black text-[#111]">سفارش با موفقیت ثبت شد</h3><p class="mt-3 text-sm text-black/55">کد پیگیری: <b id="gbm-success-tracking" class="text-[#C9A84C]">—</b></p><p id="gbm-success-note" class="mt-2 text-xs text-black/50"></p></div>'
      + '<div id="gbm-actions" class="grid grid-cols-3 gap-3 mt-6"><button type="button" id="gbm-prev" class="rounded-2xl py-3.5 border border-black/10 text-[#111] font-bold">بازگشت</button><button type="button" id="gbm-next" class="col-span-2 rounded-2xl py-3.5 text-[#111] font-black" style="background:#C9A84C">مرحله بعد</button></div>'
      + '</div></section>';
    document.body.appendChild(wrapper);

    wrapper.querySelectorAll('[data-gbm-close]').forEach(function (item) {
      item.addEventListener('click', closeBuyModal);
    });
    document.getElementById('gbm-prev').addEventListener('click', function () {
      if (state.step > 1) state.step -= 1;
      render();
    });
    document.getElementById('gbm-next').addEventListener('click', next);
    document.getElementById('gbm-product-select').addEventListener('change', function (event) {
      var sel = event.target;
      var opt = sel.options[sel.selectedIndex];
      var slug = opt && opt.getAttribute('data-slug');
      var selected = slug ? getProductBySlug(slug) : getProductByName(event.target.value);
      applySelectedProduct(selected || getProductByName(event.target.value));
      render();
    });
    document.getElementById('gbm-grams-input').addEventListener('input', function (event) {
      state.grams = Math.max(0, Number(toEn(event.target.value).replace(/[^\d.]/g, '')) || 0);
      render({ keepFocus: 'grams' });
    });
    document.getElementById('gbm-money-input').addEventListener('input', function (event) {
      var money = parseMoney(event.target.value);
      state.grams = state.price ? money / state.price : 0;
      render({ keepFocus: 'money' });
    });
    wrapper.querySelectorAll('[data-gbm-amount]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.grams = Number(chip.dataset.gbmAmount);
        render();
      });
    });
    wrapper.querySelectorAll('[data-gbm-payment]').forEach(function (item) {
      item.addEventListener('click', function () {
        state.payment = item.dataset.gbmPayment;
        if (needsPaymentDestination() && !state.destination) state.destination = nextPaymentDestination();
        if (!needsPaymentDestination()) {
          state.receiptFileName = '';
          state.receiptFile = null;
        }
        if (state.mode === 'buy' && state.payment === 'کیف پول ریالی') {
          loadWalletSnapshot().then(function () {
            render();
          });
          return;
        }
        render();
      });
    });
    document.getElementById('gbm-receipt-input').addEventListener('change', function (event) {
      var file = event.target.files && event.target.files[0];
      state.receiptFile = file || null;
      state.receiptFileName = file ? file.name : '';
      render();
    });
  }

  function render(options) {
    ensureModal();
    options = options || {};
    var money = state.grams * state.price;
    var isSell = state.mode === 'sell';
    var actionLabel = isSell ? 'فروش' : 'خرید';
    var needsApproval = exceedsTransactionMax();
    document.getElementById('global-buy-modal').setAttribute('data-gbm-mode', state.mode);
    document.getElementById('gbm-title').textContent = actionLabel + ' ' + state.product;
    var productSelect = document.getElementById('gbm-product-select');
    productSelect.innerHTML = productOptionsHtml();
    productSelect.value = state.product;
    document.getElementById('gbm-summary-product').textContent = state.product;
    document.getElementById('gbm-unit').textContent = state.unit || '۱ واحد';
    document.getElementById('gbm-amount-label').textContent = isCountUnit() ? 'تعداد' : 'مقدار به گرم';
    document.getElementById('gbm-price-caption').textContent = isSell ? 'قیمت فروش' : 'قیمت خرید';
    var priceLabel = document.getElementById('gbm-price-label');
    var T = window.TabriziAuth;
    var isGoldGram =
      T &&
      T.isGoldGramInstrument &&
      T.isGoldGramInstrument({
        slug: state.instrumentSlug,
        unitLabel: state.unit,
        unit: (state.unit || '').indexOf('عدد') >= 0 ? 'COUNT' : 'GRAM',
      });
    if (priceLabel) {
      priceLabel.textContent =
        isGoldGram && T.formatGoldPriceLine
          ? T.formatGoldPriceLine(state.price)
          : formatMoney(state.price) + ' ریال / ' + priceUnitSuffix();
    }
    if (options.keepFocus !== 'grams') document.getElementById('gbm-grams-input').value = formatDecimal(state.grams);
    if (options.keepFocus !== 'money') document.getElementById('gbm-money-input').value = formatMoney(money);
    document.getElementById('gbm-summary-grams').textContent =
      formatDecimal(state.grams) + ' ' + quantityUnitLabel();
    document.getElementById('gbm-max-text').textContent =
      'حداکثر ' +
      formatDecimal(state.maxGrams) +
      ' ' +
      quantityUnitLabel() +
      ' توسط ' +
      state.maxApprovedBy +
      ' تایید شده است.';
    document.getElementById('gbm-max-warning').classList.toggle('hidden', !needsApproval);
    document.getElementById('gbm-summary-max').textContent =
      formatDecimal(state.maxGrams) + ' ' + quantityUnitLabel();
    document.getElementById('gbm-summary-approval-row').classList.toggle('hidden', !needsApproval);
    document.getElementById('gbm-summary-payment').textContent = state.payment;
    var destinationVisible = needsPaymentDestination() && state.destination;
    var destinationBox = document.getElementById('gbm-payment-destination');
    var destinationSummary = document.getElementById('gbm-summary-destination-row');
    var receiptVisible = needsPaymentDestination();
    var receiptUpload = document.getElementById('gbm-receipt-upload');
    var receiptSummary = document.getElementById('gbm-receipt-summary');
    if (destinationBox) destinationBox.classList.toggle('hidden', !destinationVisible);
    if (destinationSummary) destinationSummary.classList.toggle('hidden', !destinationVisible);
    if (receiptUpload) receiptUpload.classList.toggle('hidden', !(receiptVisible && state.step === 2));
    if (receiptSummary) receiptSummary.classList.toggle('hidden', !(receiptVisible && state.step === 3));
    var walletHint = document.getElementById('gbm-wallet-hint');
    var walletHintText = document.getElementById('gbm-wallet-hint-text');
    var showWalletHint =
      state.mode === 'buy' && state.payment === 'کیف پول ریالی' && state.step === 2;
    if (walletHint) walletHint.classList.toggle('hidden', !showWalletHint);
    if (walletHintText && showWalletHint) {
      var totalW = orderTotalRial();
      if (state.walletRial == null) {
        walletHintText.textContent = 'در حال بارگذاری موجودی...';
      } else if (state.walletRial >= totalW) {
        walletHintText.textContent =
          'موجودی: ' +
          formatMoney(state.walletRial) +
          ' ریال — مبلغ این خرید: ' +
          formatMoney(totalW) +
          ' ریال (کافی است).';
      } else {
        walletHintText.textContent =
          'موجودی: ' +
          formatMoney(state.walletRial) +
          ' ریال — مبلغ خرید: ' +
          formatMoney(totalW) +
          ' ریال. برای تست از صفحه کیف پول «واریز تستی» استفاده کنید.';
      }
    }
    document.getElementById('gbm-receipt-label').textContent = state.receiptFileName || 'انتخاب تصویر یا PDF فیش';
    document.getElementById('gbm-receipt-status').textContent = state.receiptFileName
      ? 'وضعیت: فیش انتخاب شده و پس از ثبت برای تایید ارسال می‌شود.'
      : 'وضعیت: در انتظار ارسال فیش';
    document.getElementById('gbm-summary-receipt-name').textContent = state.receiptFileName
      ? 'فایل انتخابی: ' + state.receiptFileName
      : 'هنوز فیشی انتخاب نشده است — برای ثبت نهایی الزامی است.';
    if (destinationVisible) {
      document.getElementById('gbm-destination-bank').textContent = state.destination.bank + ' - ' + state.destination.owner;
      document.getElementById('gbm-destination-card').textContent = state.destination.card;
      document.getElementById('gbm-destination-account').textContent = state.destination.account;
      document.getElementById('gbm-destination-iban').textContent = state.destination.iban;
      document.getElementById('gbm-summary-destination-bank').textContent = state.destination.bank;
      document.getElementById('gbm-summary-destination-card').textContent = state.destination.card;
      document.getElementById('gbm-summary-destination-account').textContent = state.destination.account;
      document.getElementById('gbm-summary-destination-iban').textContent = state.destination.iban;
    }
    document.getElementById('gbm-summary-total').textContent = formatMoney(money);
    document.getElementById('gbm-payment-summary-label').textContent = isSell ? 'روش دریافت' : 'روش پرداخت';
    document.getElementById('gbm-total-label').textContent = isSell ? 'مبلغ قابل دریافت' : 'مبلغ کل';
    document.getElementById('gbm-confirm-title').textContent = isSell ? 'تأیید فروش' : 'تأیید سفارش';
    document.getElementById('gbm-terms-label').textContent = isSell
      ? 'شرایط و قوانین فروش را مطالعه کرده و می‌پذیرم.'
      : 'شرایط و قوانین خرید را مطالعه کرده و می‌پذیرم.';
    document.getElementById('gbm-success-title').textContent = needsApproval
      ? 'درخواست برای تایید کارفرما ثبت شد'
      : (receiptVisible ? 'سفارش و فیش برای تایید ثبت شد' : (isSell ? 'درخواست فروش با موفقیت ثبت شد' : 'سفارش با موفقیت ثبت شد'));
    updateNextButtonLabel();

    document.querySelectorAll('.gbm-panel').forEach(function (panel) {
      panel.classList.toggle('hidden', Number(panel.dataset.gbmPanel) !== state.step);
    });
    document.querySelectorAll('.gbm-step').forEach(function (dot) {
      dot.classList.toggle('active', Number(dot.dataset.gbmDot) === state.step);
    });
    document.querySelectorAll('.gbm-chip').forEach(function (chip) {
      chip.classList.toggle('active', Number(chip.dataset.gbmAmount) === state.grams);
    });
    document.querySelectorAll('.gbm-payment').forEach(function (item) {
      var active = item.dataset.gbmPayment === state.payment;
      item.classList.toggle('active', active);
      var icon = item.querySelector('.gbm-payment-icon');
      if (icon) icon.textContent = active ? 'radio_button_checked' : 'radio_button_unchecked';
    });
  }

  function paymentMethodCode() {
    if (state.payment === 'کیف پول ریالی') return 'WALLET_RIAL';
    if (state.payment === 'پرداخت امروزی') return 'PAY_TODAY';
    if (state.payment === 'پرداخت فردایی') return 'PAY_TOMORROW';
    if (state.payment === 'کارتخوان با کد ملی') return 'CARD_TERMINAL_NATIONAL_ID';
    if (state.payment === 'واریز بانکی') return 'BANK_TRANSFER';
    return 'BANK_TRANSFER';
  }

  function showSubmitSuccess(order) {
    document.querySelectorAll('.gbm-panel, #gbm-actions').forEach(function (el) {
      el.classList.add('hidden');
    });
    var trackingEl = document.getElementById('gbm-success-tracking');
    var code =
      (order && order.trackingCode) ||
      state.lastTrackingCode ||
      '—';
    state.lastTrackingCode = code;
    if (trackingEl) {
      trackingEl.textContent =
        window.TabriziAuth && window.TabriziAuth.formatNumberFa
          ? window.TabriziAuth.formatNumberFa(code)
          : code;
    }
    var noteEl = document.getElementById('gbm-success-note');
    if (noteEl) {
      if (state.mode === 'buy' && state.payment === 'کیف پول ریالی') {
        noteEl.textContent =
          'مبلغ از کیف پول ریالی شما کسر شد. سفارش در پنل مدیر در انتظار بررسی است.';
      } else if (needsPaymentDestination()) {
        noteEl.textContent =
          'فیش شما ثبت شد. مدیر در پنل عملیات سفارش را بررسی و تایید می‌کند.';
      } else {
        noteEl.textContent = 'وضعیت سفارش در بخش درخواست‌های شما قابل مشاهده است.';
      }
    }
    document.getElementById('gbm-success').classList.remove('hidden');
  }

  function updateNextButtonLabel() {
    var nextBtn = document.getElementById('gbm-next');
    if (!nextBtn) return;
    var needsApproval = exceedsTransactionMax();
    var receiptVisible = needsPaymentDestination();
    var isSell = state.mode === 'sell';
    nextBtn.textContent =
      state.step === 3
        ? needsApproval
          ? 'ارسال برای تایید کارفرما'
          : receiptVisible
            ? 'ثبت سفارش و ارسال فیش'
            : isSell
              ? 'ثبت درخواست فروش'
              : 'ثبت سفارش خرید'
        : 'مرحله بعد';
  }

  async function submitOrder() {
    if (!(await ensureLoggedIn())) return;
    if (!validateStep(1) || !validateStep(2)) return;
    var terms = document.getElementById('gbm-terms');
    if (terms && !terms.checked) {
      window.alert('لطفاً شرایط و قوانین را بپذیرید.');
      terms.focus();
      return;
    }
    var nextBtn = document.getElementById('gbm-next');
    if (nextBtn) {
      nextBtn.disabled = true;
      nextBtn.textContent = 'در حال ثبت...';
    }
    var T = window.TabriziAuth;
    if (!T || !T.createOrder) {
      showSubmitSuccess();
      return;
    }
    try {
      var receiptFileId;
      if (needsPaymentDestination()) {
        if (!state.receiptFile) {
          window.alert('لطفاً تصویر یا PDF فیش پرداخت را انتخاب کنید.');
          state.step = 2;
          render();
          return;
        }
        if (!T.uploadOrderReceipt) {
          window.alert('آپلود فیش در دسترس نیست. صفحه را رفرش کنید.');
          return;
        }
        var uploaded = await T.uploadOrderReceipt(state.receiptFile);
        receiptFileId = uploaded && uploaded.id;
        if (!receiptFileId) {
          window.alert('فیش آپلود نشد. دوباره تلاش کنید.');
          return;
        }
      }
      var slug =
        state.instrumentSlug ||
        (getProductByName(state.product) || {}).slug;
      if (slug && String(slug).indexOf('custom-') === 0) slug = undefined;
      var orderPayload = {
        side: state.mode === 'sell' ? 'SELL' : 'BUY',
        productNameFa: state.product,
        quantity: String(state.grams),
        paymentMethod: paymentMethodCode(),
      };
      if (slug) orderPayload.instrumentSlug = slug;
      if (receiptFileId) orderPayload.receiptFileId = receiptFileId;
      var order = await T.createOrder(orderPayload);
      if (T.refreshWallet) await T.refreshWallet();
      if (typeof window.tabriziReloadDashboard === 'function') {
        window.tabriziReloadDashboard();
      }
      showSubmitSuccess(order);
    } catch (e) {
      window.alert(e.message || 'خطا در ثبت درخواست');
    } finally {
      if (nextBtn) {
        nextBtn.disabled = false;
        updateNextButtonLabel();
      }
    }
  }

  async function next() {
    if (!(await ensureLoggedIn())) return;
    if (!validateStep(state.step)) return;
    if (state.step < 3) {
      if (state.step === 1 && needsPaymentDestination() && !state.destination) {
        state.destination = nextPaymentDestination();
      }
      if (state.step === 1 && state.mode === 'buy' && state.payment === 'کیف پول ریالی') {
        await loadWalletSnapshot();
      }
      state.step += 1;
      if (state.step === 2 && state.mode === 'buy' && state.payment === 'کیف پول ریالی') {
        await loadWalletSnapshot();
      }
      render();
      return;
    }
    submitOrder();
  }

  window.refreshTradableProductsFromServer = refreshTradableProductsFromServer;

  window.openBuyModal = async function (config) {
    if (!(await ensureLoggedIn())) return;
    ensureModal();
    await refreshTradableProductsFromServer();
    await refreshPaymentDestinationsFromApi();
    await loadWalletSnapshot();
    config = config || {};
    ensureProductOption(config);
    state.mode = 'buy';
    state.step = 1;
    var selectedProduct = null;
    if (config.slug && getProductBySlug(config.slug)) {
      selectedProduct = getProductBySlug(config.slug);
    } else {
      state.product = config.product || state.product;
      selectedProduct = getProductByName(state.product);
    }
    applySelectedProduct(selectedProduct);
    state.unit = config.unit || selectedProduct.unit || '۱ گرم';
    if (!selectedProduct || !selectedProduct.slug || String(selectedProduct.slug).indexOf('custom-') === 0) {
      var priceFromCfg = parseMoney(config.price || config.buy || selectedProduct.buy) || state.price;
      state.price = priceFromCfg;
    } else {
      state.price = selectedProduct.buy;
    }
    state.grams = Number(config.grams) || 2.5;
    state.maxGrams = Number(config.maxGrams || config.max || state.maxGrams) || state.maxGrams;
    state.maxApprovedBy = config.maxApprovedBy || state.maxApprovedBy || 'کارفرما';
    state.payment = 'کیف پول ریالی';
    state.destination = config.destination || nextPaymentDestination();
    state.receiptFileName = '';
    state.receiptFile = null;
    var terms = document.getElementById('gbm-terms');
    if (terms) terms.checked = false;
    var receiptInput = document.getElementById('gbm-receipt-input');
    if (receiptInput) receiptInput.value = '';
    document.getElementById('gbm-success').classList.add('hidden');
    document.getElementById('gbm-actions').classList.remove('hidden');
    var modal = document.getElementById('global-buy-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.style.overflow = 'hidden';
    render();
  };

  window.openSellModal = async function (config) {
    if (!(await ensureLoggedIn())) return;
    ensureModal();
    await refreshTradableProductsFromServer();
    await refreshPaymentDestinationsFromApi();
    config = config || {};
    ensureProductOption(config);
    state.mode = 'sell';
    state.step = 1;
    var selectedProduct = null;
    if (config.slug && getProductBySlug(config.slug)) {
      selectedProduct = getProductBySlug(config.slug);
    } else {
      state.product = config.product || state.product;
      selectedProduct = getProductByName(state.product);
    }
    applySelectedProduct(selectedProduct);
    state.unit = config.unit || selectedProduct.unit || '۱ گرم';
    if (!selectedProduct || !selectedProduct.slug || String(selectedProduct.slug).indexOf('custom-') === 0) {
      state.price = parseMoney(config.price || config.sell || selectedProduct.sell || state.price) || state.price;
    } else {
      state.price = selectedProduct.sell;
    }
    state.grams = Number(config.grams) || 2.5;
    state.maxGrams = Number(config.maxGrams || config.max || state.maxGrams) || state.maxGrams;
    state.maxApprovedBy = config.maxApprovedBy || state.maxApprovedBy || 'کارفرما';
    state.payment = config.payment || 'کیف پول ریالی';
    state.destination = null;
    state.receiptFileName = '';
    state.receiptFile = null;
    var terms = document.getElementById('gbm-terms');
    if (terms) terms.checked = false;
    var receiptInput = document.getElementById('gbm-receipt-input');
    if (receiptInput) receiptInput.value = '';
    document.getElementById('gbm-success').classList.add('hidden');
    document.getElementById('gbm-actions').classList.remove('hidden');
    var modal = document.getElementById('global-buy-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.style.overflow = 'hidden';
    render();
  };

  window.closeBuyModal = function () {
    var modal = document.getElementById('global-buy-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    document.body.style.overflow = '';
  };
})();
