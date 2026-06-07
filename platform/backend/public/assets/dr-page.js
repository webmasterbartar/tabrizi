(function () {
  var T = window.TabriziAuth;
  if (!T) return;

  function statusLabel(uiStatus) {
    if (uiStatus === 'approved') return { text: 'تایید شده', icon: 'check_circle', cls: 'buy' };
    if (uiStatus === 'cancelled') return { text: 'لغو شده', icon: 'cancel', cls: 'muted' };
    return { text: 'در حال بررسی', icon: 'pending', cls: 'pending' };
  }

  function shortCode(code) {
    if (!code) return '—';
    return code.length > 8 ? code.slice(-5) : code;
  }

  function buildCard(order) {
    var kind = order.side === 'SELL' ? 'sell' : 'buy';
    var typeLabel = order.side === 'SELL' ? 'فروش طلا' : 'خرید طلا';
    var st = statusLabel(order.uiStatus);
    var created = new Date(order.createdAt);
    var sortDate =
      String(created.getFullYear()) +
      String(created.getMonth() + 1).padStart(2, '0') +
      String(created.getDate()).padStart(2, '0') +
      String(created.getHours()).padStart(2, '0') +
      String(created.getMinutes()).padStart(2, '0');
    var amountNum = Number(order.totalRial || 0);
    var badgeStyle =
      st.cls === 'buy'
        ? 'background:rgba(26,120,67,.12); color:var(--buy-local);'
        : st.cls === 'pending'
          ? 'background:color-mix(in srgb,var(--pending-local) 13%,transparent); color:var(--pending-local);'
          : 'background:var(--surface-low); color:var(--text-muted); border:1px solid var(--border);';
    var iconStyle =
      kind === 'sell'
        ? 'background:rgba(170,30,30,.12); color:var(--sell-local);'
        : 'background:rgba(26,120,67,.12); color:var(--buy-local);';
    var icon = kind === 'sell' ? 'sell' : 'add_shopping_cart';
    var amountColor = kind === 'sell' ? 'var(--sell-local)' : 'var(--primary-local)';

    return (
      '<article class="dr-request dr-card rounded-[24px] p-4 md:p-5 transition" data-status="' +
      order.uiStatus +
      '" data-kind="' +
      kind +
      '" data-sort-date="' +
      sortDate +
      '" data-sort-amount="' +
      amountNum +
      '" data-type="' +
      typeLabel +
      '" data-code="' +
      shortCode(order.trackingCode) +
      '" data-weight="' +
      T.formatGramFa(order.quantity) +
      '" data-amount="' +
      T.formatMoneyFa(order.totalRial) +
      ' ریال" data-date="' +
      T.formatDateFa(order.createdAt) +
      '" data-account="کیف پول طلای تبریزی" data-note="' +
      (order.instrument ? order.instrument.nameFa : '') +
      '">' +
      '<div class="flex items-start justify-between gap-3">' +
      '<div class="flex items-center gap-3 min-w-0">' +
      '<div class="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0" style="' +
      iconStyle +
      '"><span class="material-symbols-outlined icon-fill">' +
      icon +
      '</span></div>' +
      '<div class="min-w-0"><div class="text-xs mb-1" style="color:var(--text-muted);">' +
      typeLabel +
      '</div><div class="font-black truncate" style="color:var(--text);">کد: ' +
      shortCode(order.trackingCode) +
      '</div></div></div>' +
      '<span class="inline-flex items-center gap-1 h-8 px-3 rounded-full text-xs font-bold shrink-0" style="' +
      badgeStyle +
      '"><span class="material-symbols-outlined text-[15px]">' +
      st.icon +
      '</span>' +
      st.text +
      '</span></div>' +
      '<div class="dr-soft rounded-2xl p-4 mt-4 grid grid-cols-2 md:grid-cols-4 gap-4">' +
      '<div><div class="text-[11px]" style="color:var(--text-muted);">وزن</div><div class="mt-1 font-black">' +
      T.formatGramFa(order.quantity) +
      '</div></div>' +
      '<div><div class="text-[11px]" style="color:var(--text-muted);">مبلغ</div><div class="mt-1 font-black" style="color:' +
      amountColor +
      ';">' +
      T.formatMoneyFa(order.totalRial) +
      '</div></div>' +
      '<div><div class="text-[11px]" style="color:var(--text-muted);">تاریخ</div><div class="mt-1 font-bold text-sm">' +
      T.formatDateFa(order.createdAt) +
      '</div></div>' +
      '<div class="flex md:justify-end items-end"><button type="button" class="dr-detail-btn text-sm font-bold inline-flex items-center gap-1" style="color:var(--primary-local);">جزئیات<span class="material-symbols-outlined text-[18px]">chevron_left</span></button></div></div>' +
      '</div></article>'
    );
  }

  function updateStats(orders) {
    var total = orders.length;
    var pending = orders.filter(function (o) {
      return o.uiStatus === 'pending';
    }).length;
    var approved = orders.filter(function (o) {
      return o.uiStatus === 'approved';
    }).length;
    var els = document.querySelectorAll('[data-dr-stat]');
    els.forEach(function (el) {
      var key = el.getAttribute('data-dr-stat');
      if (key === 'total') el.textContent = String(total);
      if (key === 'pending') el.textContent = String(pending);
      if (key === 'approved') el.textContent = String(approved);
    });
  }

  async function loadOrders() {
    var list = document.getElementById('requests-list');
    var empty = document.getElementById('dr-empty');
    if (!list) return;
    list.querySelectorAll('article').forEach(function (n) {
      n.remove();
    });
    try {
      var orders = await T.fetchOrders();
      updateStats(orders);
      if (!orders.length) {
        if (empty) {
          empty.classList.remove('hidden');
          var title = empty.querySelector('.font-black');
          if (title) title.textContent = 'هنوز درخواستی ثبت نشده';
        }
        window.__drOrdersRendered = true;
        if (typeof window.initDrUI === 'function') window.initDrUI();
        return;
      }
      if (empty) empty.classList.add('hidden');
      var html = orders.map(buildCard).join('');
      if (empty) empty.insertAdjacentHTML('beforebegin', html);
      else list.insertAdjacentHTML('beforeend', html);
      window.__drOrdersRendered = true;
      if (typeof window.initDrUI === 'function') window.initDrUI();
    } catch (e) {
      console.error(e);
      if (empty) {
        empty.classList.remove('hidden');
        empty.querySelector('.font-black').textContent = 'خطا در بارگذاری درخواست‌ها';
      }
    }
  }

  document.addEventListener('DOMContentLoaded', async function () {
    var user = await T.requireAuth('vorod.html');
    if (!user) return;
    T.applyUserToPage(user);
    try {
      await T.refreshWallet();
    } catch (e) {
      console.error(e);
    }
    await loadOrders();
  });
})();
