/**
 * مرکز عملیات پنل مدیر — سفارش‌ها، فیش، حواله، واریز/برداشت
 */
(function () {
  var api = window.TabriziAuth;
  if (!api) return;

  var STATUS_FA = {
    PENDING_REVIEW: 'در انتظار بررسی',
    AWAITING_RECEIPT: 'منتظر رسید',
    APPROVED: 'تایید شده',
    SETTLED: 'تسویه شده',
    REJECTED: 'رد شده',
    CANCELLED: 'لغو شده',
    DRAFT: 'پیش‌نویس',
    PENDING: 'در انتظار',
    COMPLETED: 'تکمیل شده',
    FAILED: 'ناموفق',
    AWAITING_PAYMENT: 'منتظر پرداخت',
    CONFIRMED: 'تایید شده',
    PAID: 'پرداخت شده',
    POSTED: 'ثبت شده',
  };

  var PAYMENT_FA = {
    WALLET_RIAL: 'کیف پول ریالی',
    BANK_TRANSFER: 'واریز بانکی',
    PAY_TODAY: 'پرداخت امروزی',
    PAY_TOMORROW: 'پرداخت فردایی',
    CARD_TERMINAL_NATIONAL_ID: 'کارتخوان + کد ملی',
  };

  var TRANSFER_STATUS_FA = {
    PENDING: 'در انتظار',
    COMPLETED: 'انجام شد',
    CANCELLED: 'لغو',
    FAILED: 'ناموفق',
  };

  var currentTab = 'orders';
  var lastOpsStats = null;

  function opsTd(label, html, extraClass) {
    var cls = 'p-3' + (extraClass ? ' ' + extraClass : '');
    var attr = label ? ' data-label="' + label + '"' : '';
    return '<td class="' + cls + '"' + attr + '>' + html + '</td>';
  }

  function statusPill(status, kind) {
    var cls = 'ops-pill-muted';
    if (
      status === 'PENDING_REVIEW' ||
      status === 'AWAITING_RECEIPT' ||
      status === 'PENDING' ||
      status === 'AWAITING_PAYMENT'
    ) {
      cls = 'ops-pill-warn';
    } else if (status === 'APPROVED' || status === 'SETTLED' || status === 'COMPLETED' || status === 'CONFIRMED' || status === 'POSTED' || status === 'PAID') {
      cls = 'ops-pill-ok';
    } else if (status === 'REJECTED' || status === 'CANCELLED' || status === 'FAILED') {
      cls = 'ops-pill-err';
    }
    var label = STATUS_FA[status] || TRANSFER_STATUS_FA[status] || status;
    return '<span class="ops-pill ' + cls + '">' + label + '</span>';
  }

  function paymentPill(method, hasReceipt, needsReceipt) {
    var parts = [];
    parts.push('<span class="ops-pill ops-pill-info">' + (PAYMENT_FA[method] || method) + '</span>');
    if (hasReceipt) {
      parts.push('<span class="ops-pill ops-pill-ok"><span class="material-symbols-outlined text-[14px]">receipt</span>فیش</span>');
    } else if (needsReceipt) {
      parts.push('<span class="ops-pill ops-pill-warn">بدون فیش</span>');
    }
    return parts.join(' ');
  }

  function updateOpsTabBadge(tab, count) {
    var btn = document.querySelector('[data-ops-tab="' + tab + '"]');
    if (!btn) return;
    var n = Number(count) || 0;
    var badge = btn.querySelector('.ops-tab-badge');
    if (n > 0) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'ops-tab-badge';
        badge.setAttribute('aria-label', n + ' مورد در انتظار');
        btn.appendChild(badge);
      }
      badge.textContent = api.formatNumberFa(n, 0);
    } else if (badge) {
      badge.remove();
    }
  }

  function updateWalletHint(s) {
    var hint = document.getElementById('ops-wallet-hint');
    var text = document.getElementById('ops-wallet-hint-text');
    var depBtn = document.getElementById('ops-goto-deposits-btn');
    var wdBtn = document.getElementById('ops-goto-withdrawals-btn');
    if (!hint || !s) return;
    var dep = s.depositsPending || 0;
    var wd = s.withdrawalsPending || 0;
    if (dep <= 0 && wd <= 0) {
      hint.classList.add('hidden');
      return;
    }
    hint.classList.remove('hidden');
    var parts = [];
    if (dep > 0) parts.push(api.formatNumberFa(dep, 0) + ' واریز');
    if (wd > 0) parts.push(api.formatNumberFa(wd, 0) + ' برداشت');
    if (text) {
      text.textContent =
        parts.join(' و ') + ' در انتظار تأیید — در تب «واریز» یا «برداشت» نمایش داده می‌شود (نه در سفارش‌ها).';
    }
    if (depBtn) {
      depBtn.classList.toggle('hidden', dep <= 0);
      depBtn.textContent = dep > 0 ? 'مشاهده واریزها (' + api.formatNumberFa(dep, 0) + ')' : 'تب واریز';
    }
    if (wdBtn) {
      wdBtn.classList.toggle('hidden', wd <= 0);
      wdBtn.textContent = wd > 0 ? 'مشاهده برداشت‌ها (' + api.formatNumberFa(wd, 0) + ')' : 'تب برداشت';
    }
  }

  async function loadOpsStats() {
    try {
      var s = await api.adminOperationsStats();
      lastOpsStats = s;
      updateOpsTabBadge('deposits', s.depositsPending);
      updateOpsTabBadge('withdrawals', s.withdrawalsPending);
      updateWalletHint(s);
      var dashDep = document.getElementById('dash-deposits-btn');
      if (dashDep) dashDep.classList.toggle('hidden', !(s.depositsPending > 0));
      var elNeeds = document.getElementById('ops-stat-needs');
      var elOrders = document.getElementById('ops-stat-orders');
      var elReceipt = document.getElementById('ops-stat-receipt');
      var elTransfers = document.getElementById('ops-stat-transfers');
      var elWallet = document.getElementById('ops-stat-wallet');
      if (elNeeds) elNeeds.textContent = api.formatNumberFa(s.needsAction, 0);
      var elNeedsInline = document.getElementById('ops-stat-needs-inline');
      if (elNeedsInline) elNeedsInline.textContent = api.formatNumberFa(s.needsAction, 0);
      if (elOrders) {
        elOrders.textContent = api.formatNumberFa(
          (s.ordersPendingReview || 0) + (s.ordersApproved || 0),
          0,
        );
      }
      if (elReceipt) elReceipt.textContent = api.formatNumberFa(s.ordersAwaitingReceipt, 0);
      if (elTransfers) elTransfers.textContent = api.formatNumberFa(s.transfersPending, 0);
      if (elWallet) {
        elWallet.textContent =
          api.formatNumberFa(s.depositsPending, 0) +
          ' / ' +
          api.formatNumberFa(s.withdrawalsPending, 0);
      }
      return s;
    } catch (e) {
      return null;
    }
  }

  function setTab(tab) {
    currentTab = tab;
    document.querySelectorAll('[data-ops-tab]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-ops-tab') === tab);
    });
    var ordersToolbar = document.getElementById('ops-toolbar-orders');
    var otherToolbar = document.getElementById('ops-toolbar-other');
    if (ordersToolbar) ordersToolbar.classList.toggle('hidden', tab !== 'orders');
    if (otherToolbar) otherToolbar.classList.toggle('hidden', tab === 'orders');

    var genericStatus = document.getElementById('ops-generic-filter-status');
    if (genericStatus && tab !== 'orders') {
      var list = ['', 'PENDING', 'COMPLETED', 'CANCELLED', 'FAILED'];
      if (tab === 'deposits') list = ['', 'PENDING', 'AWAITING_PAYMENT', 'CONFIRMED', 'REJECTED', 'CANCELLED'];
      if (tab === 'withdrawals') list = ['', 'PENDING', 'APPROVED', 'PAID', 'REJECTED', 'CANCELLED'];
      if (tab === 'converts') list = ['', 'PENDING', 'APPROVED', 'POSTED', 'REJECTED', 'CANCELLED'];
      genericStatus.innerHTML = list
        .map(function (v) {
          var label = v ? STATUS_FA[v] || TRANSFER_STATUS_FA[v] || v : 'همه وضعیت‌ها';
          return '<option value="' + v + '">' + label + '</option>';
        })
        .join('');
    }
    loadCurrentTab();
  }

  function orderActionsHtml(order) {
    if (order.status === 'SETTLED' || order.status === 'REJECTED' || order.status === 'CANCELLED') {
      return (
        '<button type="button" class="text-primary text-xs font-bold" data-order-view="' +
        order.id +
        '">جزئیات</button>'
      );
    }
    var id = order.id;
    var parts = [
      '<button type="button" class="text-primary text-xs font-bold" data-order-view="' +
        id +
        '">جزئیات</button>',
    ];
    if (order.status === 'PENDING_REVIEW' || order.status === 'AWAITING_RECEIPT') {
      parts.push(
        '<button type="button" data-order-action="complete" data-id="' +
          id +
          '" class="text-tertiary text-xs font-bold mr-1">تایید و تسویه</button>',
      );
      parts.push(
        '<button type="button" data-order-action="reject" data-id="' +
          id +
          '" class="text-error text-xs font-bold">رد</button>',
      );
    } else if (order.status === 'APPROVED') {
      parts.push(
        '<button type="button" data-order-action="settle" data-id="' +
          id +
          '" class="text-tertiary text-xs font-bold">تسویه</button>',
      );
    }
    return parts.join(' ');
  }

  async function loadOrdersTable() {
    var tbody = document.getElementById('ops-tbody');
    var empty = document.getElementById('ops-empty-hint');
    if (!tbody) return;
    tbody.innerHTML =
      '<tr><td colspan="7" class="p-4 text-center text-outline">در حال بارگذاری…</td></tr>';
    if (empty) empty.classList.add('hidden');

    var statusEl = document.getElementById('orders-filter-status');
    var statusVal = statusEl ? statusEl.value : '';
    var filters = { limit: 120 };
    if (statusVal === 'needsAction') filters.needsAction = true;
    else if (statusVal) filters.status = statusVal;
    var sideEl = document.getElementById('orders-filter-side');
    if (sideEl && sideEl.value) filters.side = sideEl.value;
    var payEl = document.getElementById('orders-filter-payment');
    if (payEl && payEl.value) filters.paymentMethod = payEl.value;
    var searchEl = document.getElementById('orders-filter-search');
    if (searchEl && searchEl.value.trim()) filters.search = searchEl.value.trim();
    var receiptOnly = document.getElementById('orders-filter-receipt-only');
    if (receiptOnly && receiptOnly.checked) filters.hasReceipt = true;

    try {
      var orders = await api.adminListOrders(filters);
      if (!orders.length) {
        tbody.innerHTML = '';
        if (empty) empty.classList.remove('hidden');
        return;
      }
      if (empty) empty.classList.add('hidden');
      tbody.innerHTML = orders
        .map(function (o) {
          return (
            '<tr class="ops-row border-t border-outline/10" data-order-id="' +
            o.id +
            '">' +
            opsTd('کد', '<span class="font-mono text-xs font-bold">' + (o.trackingCode || '—') + '</span>') +
            opsTd(
              'کاربر',
              '<div class="text-xs"><div class="font-bold">' +
                (o.user.fullName || '—') +
                '</div><div class="text-outline">' +
                api.formatPhoneFa(o.user.phone) +
                '</div></div>',
            ) +
            opsTd(
              'جزئیات',
              '<div class="text-xs"><div>' +
                o.instrument +
                ' · <b>' +
                (o.side === 'BUY' ? 'خرید' : 'فروش') +
                '</b></div><div class="mt-1 flex flex-wrap gap-1">' +
                paymentPill(o.paymentMethod, o.hasReceipt, o.needsReceipt) +
                '</div></div>',
            ) +
            opsTd(
              'مبلغ',
              '<div class="text-xs"><div>' +
                api.formatMoneyFa(o.totalRial) +
                ' ریال</div><div class="text-outline">' +
                api.formatGramFa(o.quantity) +
                '</div></div>',
            ) +
            opsTd('وضعیت', statusPill(o.status)) +
            opsTd(
              'تاریخ',
              '<span class="text-xs text-outline">' + api.formatDateFa(o.createdAt) + '</span>',
            ) +
            opsTd('عملیات', orderActionsHtml(o), 'ops-cell-actions whitespace-nowrap') +
            '</tr>'
          );
        })
        .join('');
    } catch (e) {
      tbody.innerHTML =
        '<tr><td colspan="7" class="p-4 text-error">' + (e.message || 'خطا') + '</td></tr>';
    }
  }

  async function loadTransfersTable() {
    var tbody = document.getElementById('ops-tbody');
    var empty = document.getElementById('ops-empty-hint');
    var statusEl = document.getElementById('ops-generic-filter-status');
    var status = statusEl ? statusEl.value : '';
    tbody.innerHTML =
      '<tr><td colspan="7" class="p-4 text-center text-outline">در حال بارگذاری…</td></tr>';
    try {
      var rows = await api.adminListTransfers(status || undefined, 100);
      if (!rows.length) {
        tbody.innerHTML = '';
        if (empty) empty.classList.remove('hidden');
        return;
      }
      if (empty) empty.classList.add('hidden');
      tbody.innerHTML = rows
        .map(function (t) {
          var actions =
            t.status === 'PENDING'
              ? '<button type="button" data-transfer-action="complete" data-id="' +
                t.id +
                '" class="text-tertiary text-xs font-bold mr-1">تایید</button>' +
                '<button type="button" data-transfer-action="cancel" data-id="' +
                t.id +
                '" class="text-error text-xs font-bold">لغو</button>'
              : '—';
          return (
            '<tr class="border-t border-outline/10">' +
            opsTd('کد', '<span class="font-mono text-xs">' + (t.trackingCode || '—') + '</span>') +
            opsTd('فرستنده', '<span class="text-xs">' + (t.sender.fullName || t.sender.phone) + '</span>') +
            opsTd(
              'گیرنده',
              '<span class="text-xs">به: ' +
                t.recipientFullName +
                '<br/><span class="text-outline">' +
                api.formatPhoneFa(t.recipientPhone) +
                '</span></span>',
            ) +
            opsTd(
              'مقدار',
              '<span class="text-xs">' +
                api.formatGramFa(t.amountGrams) +
                (t.instrument ? '<br/><span class="text-outline">' + t.instrument + '</span>' : '') +
                '</span>',
            ) +
            opsTd('وضعیت', statusPill(t.status)) +
            opsTd('تاریخ', '<span class="text-xs text-outline">' + api.formatDateFa(t.createdAt) + '</span>') +
            opsTd('عملیات', actions, 'ops-cell-actions') +
            '</tr>'
          );
        })
        .join('');
    } catch (e) {
      tbody.innerHTML =
        '<tr><td colspan="7" class="p-4 text-error">' + (e.message || 'خطا') + '</td></tr>';
    }
  }

  async function loadDepositsTable() {
    var tbody = document.getElementById('ops-tbody');
    var empty = document.getElementById('ops-empty-hint');
    var statusEl = document.getElementById('ops-generic-filter-status');
    tbody.innerHTML =
      '<tr><td colspan="7" class="p-4 text-center text-outline">در حال بارگذاری…</td></tr>';
    try {
      var rows = await api.adminListDeposits(
        statusEl && statusEl.value ? statusEl.value : undefined,
        100,
      );
      if (!rows.length) {
        tbody.innerHTML = '';
        if (empty) empty.classList.remove('hidden');
        return;
      }
      if (empty) empty.classList.add('hidden');
      tbody.innerHTML = rows
        .map(function (d) {
          var depActs =
            d.status === 'PENDING' || d.status === 'AWAITING_PAYMENT'
              ? '<button type="button" class="ops-act-confirm px-2 py-1 rounded-lg text-[11px] font-bold" data-ops-act="confirm-deposit" data-id="' +
                d.id +
                '">تأیید</button> <button type="button" class="ops-act-reject px-2 py-1 rounded-lg text-[11px]" data-ops-act="reject-deposit" data-id="' +
                d.id +
                '">رد</button>'
              : '—';
          return (
            '<tr class="border-t border-outline/10">' +
            opsTd('کد', '<span class="font-mono text-xs">' + (d.trackingCode || d.id.slice(0, 8)) + '</span>') +
            opsTd('کاربر', '<span class="text-xs">' + (d.user.fullName || d.user.phone) + '</span>') +
            opsTd(
              'جزئیات',
              '<span class="text-xs">واریز · ' +
                (d.method || '—') +
                (d.bankIdentifier ? '<br/>' + d.bankIdentifier : '') +
                '</span>',
            ) +
            opsTd('مبلغ', api.formatMoneyFa(d.amountRial) + ' ریال') +
            opsTd('وضعیت', statusPill(d.status)) +
            opsTd('تاریخ', '<span class="text-xs text-outline">' + api.formatDateFa(d.createdAt) + '</span>') +
            opsTd('عملیات', depActs, 'ops-cell-actions text-xs') +
            '</tr>'
          );
        })
        .join('');
    } catch (e) {
      tbody.innerHTML =
        '<tr><td colspan="7" class="p-4 text-error">' + (e.message || 'خطا') + '</td></tr>';
    }
  }

  async function loadWithdrawalsTable() {
    var tbody = document.getElementById('ops-tbody');
    var empty = document.getElementById('ops-empty-hint');
    var statusEl = document.getElementById('ops-generic-filter-status');
    tbody.innerHTML =
      '<tr><td colspan="7" class="p-4 text-center text-outline">در حال بارگذاری…</td></tr>';
    try {
      var rows = await api.adminListWithdrawals(
        statusEl && statusEl.value ? statusEl.value : undefined,
        100,
      );
      if (!rows.length) {
        tbody.innerHTML = '';
        if (empty) empty.classList.remove('hidden');
        return;
      }
      if (empty) empty.classList.add('hidden');
      tbody.innerHTML = rows
        .map(function (w) {
          var bank = w.bankAccount
            ? w.bankAccount.bankName + ' · ' + (w.bankAccount.iban || '')
            : '—';
          var wActs =
            w.status === 'PENDING'
              ? '<button type="button" class="ops-act-confirm px-2 py-1 rounded-lg text-[11px] font-bold" data-ops-act="confirm-withdrawal" data-id="' +
                w.id +
                '">تأیید</button> <button type="button" class="ops-act-reject px-2 py-1 rounded-lg text-[11px]" data-ops-act="reject-withdrawal" data-id="' +
                w.id +
                '">رد</button>'
              : '—';
          return (
            '<tr class="border-t border-outline/10">' +
            opsTd('کد', '<span class="font-mono text-xs">' + (w.trackingCode || '—') + '</span>') +
            opsTd('کاربر', '<span class="text-xs">' + (w.user.fullName || w.user.phone) + '</span>') +
            opsTd(
              'جزئیات',
              '<span class="text-xs">برداشت<br/><span class="text-outline">' + bank + '</span></span>',
            ) +
            opsTd('مبلغ', api.formatMoneyFa(w.amountRial) + ' ریال') +
            opsTd('وضعیت', statusPill(w.status)) +
            opsTd('تاریخ', '<span class="text-xs text-outline">' + api.formatDateFa(w.createdAt) + '</span>') +
            opsTd('عملیات', wActs, 'ops-cell-actions text-xs') +
            '</tr>'
          );
        })
        .join('');
    } catch (e) {
      tbody.innerHTML =
        '<tr><td colspan="7" class="p-4 text-error">' + (e.message || 'خطا') + '</td></tr>';
    }
  }

  async function loadConvertsTable() {
    var tbody = document.getElementById('ops-tbody');
    var empty = document.getElementById('ops-empty-hint');
    var statusEl = document.getElementById('ops-generic-filter-status');
    tbody.innerHTML =
      '<tr><td colspan="7" class="p-4 text-center text-outline">در حال بارگذاری…</td></tr>';
    try {
      var rows = await api.adminListConverts(
        statusEl && statusEl.value ? statusEl.value : undefined,
        100,
      );
      if (!rows.length) {
        tbody.innerHTML = '';
        if (empty) empty.classList.remove('hidden');
        return;
      }
      if (empty) empty.classList.add('hidden');
      tbody.innerHTML = rows
        .map(function (c) {
          var detail =
            c.direction === 'RIAL_TO_GOLD'
              ? 'ریال → طلا'
              : c.direction === 'GOLD_TO_RIAL'
                ? 'طلا → ریال'
                : c.direction;
          var amount =
            c.amountRial != null
              ? api.formatMoneyFa(c.amountRial) + ' ریال'
              : c.amountGoldGrams != null
                ? api.formatGramFa(c.amountGoldGrams)
                : '—';
          var cActs =
            c.status === 'PENDING' && c.direction === 'GOLD_TO_RIAL'
              ? '<button type="button" class="ops-act-confirm px-2 py-1 rounded-lg text-[11px] font-bold" data-ops-act="confirm-convert" data-id="' +
                c.id +
                '">تأیید</button> <button type="button" class="ops-act-reject px-2 py-1 rounded-lg text-[11px]" data-ops-act="reject-convert" data-id="' +
                c.id +
                '">رد</button>'
              : '—';
          return (
            '<tr class="border-t border-outline/10">' +
            opsTd('کد', '<span class="font-mono text-xs">' + (c.trackingCode || '—') + '</span>') +
            opsTd('کاربر', '<span class="text-xs">' + (c.user.fullName || c.user.phone) + '</span>') +
            opsTd('جزئیات', '<span class="text-xs">' + detail + '</span>') +
            opsTd('مبلغ', '<span class="text-xs">' + amount + '</span>') +
            opsTd('وضعیت', statusPill(c.status)) +
            opsTd('تاریخ', '<span class="text-xs text-outline">' + api.formatDateFa(c.createdAt) + '</span>') +
            opsTd('عملیات', cActs, 'ops-cell-actions text-xs') +
            '</tr>'
          );
        })
        .join('');
    } catch (e) {
      tbody.innerHTML =
        '<tr><td colspan="7" class="p-4 text-error">' + (e.message || 'خطا') + '</td></tr>';
    }
  }

  function loadCurrentTab() {
    if (currentTab === 'orders') loadOrdersTable();
    else if (currentTab === 'transfers') loadTransfersTable();
    else if (currentTab === 'deposits') loadDepositsTable();
    else if (currentTab === 'withdrawals') loadWithdrawalsTable();
    else if (currentTab === 'converts') loadConvertsTable();
  }

  function closeOrderDrawer() {
    var drawer = document.getElementById('order-detail-drawer');
    if (drawer) {
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
    }
  }

  function openOrderDrawer() {
    var drawer = document.getElementById('order-detail-drawer');
    if (drawer) {
      drawer.classList.add('open');
      drawer.setAttribute('aria-hidden', 'false');
    }
  }

  async function showOrderDetail(orderId) {
    var box = document.getElementById('order-detail-content');
    if (!box) return;
    openOrderDrawer();
    box.innerHTML = '<p class="text-outline text-sm">در حال بارگذاری…</p>';
    try {
      var o = await api.adminGetOrder(orderId);
      var historyHtml = '';
      if (o.statusHistory && o.statusHistory.length) {
        historyHtml =
          '<ul class="ops-timeline text-xs mt-2 space-y-0">' +
          o.statusHistory
            .map(function (h) {
              return (
                '<li><b>' +
                (STATUS_FA[h.status] || h.status) +
                '</b><br/><span class="text-outline">' +
                (h.message || '') +
                ' · ' +
                api.formatDateFa(h.createdAt) +
                '</span></li>'
              );
            })
            .join('') +
          '</ul>';
      }

      var receiptHtml = '';
      if (o.receipt) {
        var receiptUrl = o.receipt.url || '';
        var isImage =
          o.receipt.mimeType && o.receipt.mimeType.indexOf('image/') === 0;
        var preview =
          isImage
            ? '<a href="' +
              receiptUrl +
              '" target="_blank" rel="noopener" class="block mt-2">' +
              '<img src="' +
              receiptUrl +
              '" alt="فیش" class="max-h-64 w-full object-contain rounded-lg border border-outline/20 bg-surface-low" />' +
              '</a>'
            : '<a href="' +
              receiptUrl +
              '" target="_blank" rel="noopener" class="inline-flex items-center gap-1 mt-2 text-primary font-bold">' +
              '<span class="material-symbols-outlined text-[18px]">picture_as_pdf</span>مشاهده PDF فیش' +
              '</a>';
        receiptHtml =
          '<div class="admin-card p-3 mt-3 text-xs">' +
          '<b class="flex items-center gap-1 text-primary"><span class="material-symbols-outlined">receipt</span>فیش پرداخت</b>' +
          '<p class="mt-2 text-outline">نام فایل: ' +
          o.receipt.originalName +
          '</p>' +
          preview +
          '</div>';
      } else if (o.needsReceipt) {
        receiptHtml =
          '<div class="admin-card p-3 mt-3 text-xs border-primary/30">' +
          '<b class="text-primary">فیش هنوز در سیستم ثبت نشده</b>' +
          '<p class="text-outline mt-1">سفارش منتظر ارسال فیش از طرف کاربر است.</p>' +
          '</div>';
      }

      var accountHtml = '';
      if (o.receivingAccount) {
        var acc = o.receivingAccount;
        accountHtml =
          '<div class="admin-card p-3 mt-3 text-xs">' +
          '<b>حساب مقصد واریز</b>' +
          '<p class="mt-2">' +
          acc.bankName +
          ' — ' +
          acc.ownerName +
          '</p>' +
          '<p class="text-outline">شبا: ' +
          acc.iban +
          '</p>' +
          (acc.cardNumber ? '<p class="text-outline">کارت: ' + acc.cardNumber + '</p>' : '') +
          (acc.accountNo ? '<p class="text-outline">حساب: ' + acc.accountNo + '</p>' : '') +
          '</div>';
      }

      var actions =
        o.status !== 'SETTLED' && o.status !== 'REJECTED' && o.status !== 'CANCELLED'
          ? '<div class="flex flex-wrap gap-2 mt-4 pt-4 border-t border-outline/20">' +
            (o.status === 'PENDING_REVIEW' || o.status === 'AWAITING_RECEIPT'
              ? '<button type="button" class="btn-primary text-sm" data-order-action="complete" data-id="' +
                o.id +
                '">تایید و تسویه</button>'
              : '') +
            (o.status === 'APPROVED'
              ? '<button type="button" class="btn-primary text-sm" data-order-action="settle" data-id="' +
                o.id +
                '">تسویه</button>'
              : '') +
            '<button type="button" class="btn-ghost text-sm" data-order-action="reject" data-id="' +
            o.id +
            '">رد سفارش</button></div>'
          : '';

      box.innerHTML =
        '<div class="flex items-start justify-between gap-3 mb-4">' +
        '<div><h2 class="text-lg font-extrabold">سفارش ' +
        o.trackingCode +
        '</h2>' +
        '<p class="text-xs text-outline mt-1">' +
        api.formatDateFa(o.createdAt) +
        '</p></div>' +
        '<button type="button" id="order-detail-close-btn" class="btn-ghost text-sm">بستن</button></div>' +
        statusPill(o.status) +
        '<div class="grid grid-cols-2 gap-3 mt-4 text-sm">' +
        '<div class="ops-stat"><span class="text-xs text-outline">کاربر</span><b class="text-sm">' +
        (o.user.fullName || '—') +
        '</b><p class="text-xs text-outline">' +
        api.formatPhoneFa(o.user.phone) +
        '</p></div>' +
        '<div class="ops-stat"><span class="text-xs text-outline">معامله</span><b class="text-sm">' +
        (o.side === 'BUY' ? 'خرید' : 'فروش') +
        ' ' +
        o.instrument +
        '</b></div>' +
        '<div class="ops-stat"><span class="text-xs text-outline">مبلغ</span><b class="text-sm">' +
        api.formatMoneyFa(o.totalRial) +
        ' ریال</b></div>' +
        '<div class="ops-stat"><span class="text-xs text-outline">مقدار</span><b class="text-sm">' +
        api.formatGramFa(o.quantity) +
        '</b></div>' +
        '</div>' +
        '<p class="text-xs mt-3 flex flex-wrap gap-2">' +
        paymentPill(o.paymentMethod, o.hasReceipt, o.needsReceipt) +
        '</p>' +
        receiptHtml +
        accountHtml +
        '<div class="mt-4"><b class="text-sm">تاریخچه وضعیت</b>' +
        historyHtml +
        '</div>' +
        actions;

      document.getElementById('order-detail-close-btn').addEventListener('click', closeOrderDrawer);
      box.querySelectorAll('[data-order-action]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          onOrderAction(btn.getAttribute('data-order-action'), btn.getAttribute('data-id'));
        });
      });
    } catch (e) {
      box.innerHTML = '<p class="text-error">' + (e.message || 'خطا') + '</p>';
    }
  }

  async function onOrderAction(action, id) {
    if (action === 'reject' && !confirm('این سفارش رد شود؟ در صورت پرداخت از کیف، مبلغ بازگردانده می‌شود.')) {
      return;
    }
    try {
      await api.adminOrderAction(id, action);
      if (window.AdminPage && window.AdminPage.showToast) {
        window.AdminPage.showToast('عملیات انجام شد');
      }
      closeOrderDrawer();
      await loadOpsStats();
      loadCurrentTab();
      if (window.AdminPage && window.AdminPage.loadDashboard) {
        window.AdminPage.loadDashboard();
      }
    } catch (e) {
      if (window.AdminPage && window.AdminPage.showToast) {
        window.AdminPage.showToast(e.message || 'خطا', true);
      }
    }
  }

  async function onTransferAction(action, id) {
    if (action === 'cancel' && !confirm('حواله لغو شود؟')) return;
    try {
      await api.adminSetTransferStatus(
        id,
        action === 'complete' ? 'COMPLETED' : 'CANCELLED',
      );
      if (window.AdminPage && window.AdminPage.showToast) {
        window.AdminPage.showToast('وضعیت حواله به‌روز شد');
      }
      await loadOpsStats();
      loadTransfersTable();
    } catch (e) {
      if (window.AdminPage && window.AdminPage.showToast) {
        window.AdminPage.showToast(e.message || 'خطا', true);
      }
    }
  }

  async function onOpsAction(action, id) {
    if (!id || !action) return;
    if (!window.confirm('این عملیات انجام شود؟')) return;
    try {
      if (action === 'confirm-deposit') await api.adminConfirmDeposit(id);
      else if (action === 'reject-deposit') await api.adminRejectDeposit(id, 'رد توسط مدیر');
      else if (action === 'confirm-withdrawal') await api.adminConfirmWithdrawal(id);
      else if (action === 'reject-withdrawal') await api.adminRejectWithdrawal(id);
      else if (action === 'confirm-convert') await api.adminConfirmConvert(id);
      else if (action === 'reject-convert') await api.adminRejectConvert(id);
      await loadOpsStats();
      loadCurrentTab();
    } catch (e) {
      window.alert(e.message || 'خطا');
    }
  }

  function applyNeedsActionFilter() {
    var statusEl = document.getElementById('orders-filter-status');
    if (statusEl) statusEl.value = 'needsAction';
    currentTab = 'orders';
    document.querySelectorAll('[data-ops-tab]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-ops-tab') === 'orders');
    });
    var ordersToolbar = document.getElementById('ops-toolbar-orders');
    var otherToolbar = document.getElementById('ops-toolbar-other');
    if (ordersToolbar) ordersToolbar.classList.remove('hidden');
    if (otherToolbar) otherToolbar.classList.add('hidden');
    loadOrdersTable();
  }

  function bindOpsEvents() {
    var needsBtn = document.getElementById('ops-filter-needs-btn');
    if (needsBtn) {
      needsBtn.addEventListener('click', function () {
        applyNeedsActionFilter();
      });
    }

    var gotoDep = document.getElementById('ops-goto-deposits-btn');
    if (gotoDep) gotoDep.addEventListener('click', function () { setTab('deposits'); });
    var gotoWd = document.getElementById('ops-goto-withdrawals-btn');
    if (gotoWd) gotoWd.addEventListener('click', function () { setTab('withdrawals'); });
    var walletStatBtn = document.getElementById('ops-stat-wallet-btn');
    if (walletStatBtn) {
      walletStatBtn.addEventListener('click', function () {
        if (lastOpsStats && (lastOpsStats.withdrawalsPending || 0) > 0 && !(lastOpsStats.depositsPending || 0)) {
          setTab('withdrawals');
        } else {
          setTab('deposits');
        }
      });
    }

    document.querySelectorAll('[data-ops-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setTab(btn.getAttribute('data-ops-tab'));
      });
    });

    var ordersRefresh = document.getElementById('orders-refresh');
    if (ordersRefresh) {
      ordersRefresh.addEventListener('click', function () {
        loadOpsStats();
        loadCurrentTab();
      });
    }

    var genericRefresh = document.getElementById('ops-generic-refresh');
    if (genericRefresh) {
      genericRefresh.addEventListener('click', function () {
        loadOpsStats();
        loadCurrentTab();
      });
    }

    ['orders-filter-status', 'orders-filter-side', 'orders-filter-payment'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('change', loadOrdersTable);
    });
    var receiptOnly = document.getElementById('orders-filter-receipt-only');
    if (receiptOnly) receiptOnly.addEventListener('change', loadOrdersTable);

    var searchEl = document.getElementById('orders-filter-search');
    if (searchEl) {
      var searchTimer;
      searchEl.addEventListener('input', function () {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(loadOrdersTable, 350);
      });
    }

    var genericStatus = document.getElementById('ops-generic-filter-status');
    if (genericStatus) genericStatus.addEventListener('change', loadCurrentTab);

    var tbody = document.getElementById('ops-tbody');
    if (tbody) {
      tbody.addEventListener('click', function (e) {
        var actionBtn = e.target.closest('[data-order-action]');
        if (actionBtn) {
          e.stopPropagation();
          onOrderAction(actionBtn.getAttribute('data-order-action'), actionBtn.getAttribute('data-id'));
          return;
        }
        var viewBtn = e.target.closest('[data-order-view]');
        if (viewBtn) {
          showOrderDetail(viewBtn.getAttribute('data-order-view'));
          return;
        }
        var row = e.target.closest('[data-order-id]');
        if (row) showOrderDetail(row.getAttribute('data-order-id'));

        var transferBtn = e.target.closest('[data-transfer-action]');
        if (transferBtn) {
          onTransferAction(
            transferBtn.getAttribute('data-transfer-action'),
            transferBtn.getAttribute('data-id'),
          );
          return;
        }

        var opsBtn = e.target.closest('[data-ops-act]');
        if (opsBtn) {
          onOpsAction(opsBtn.getAttribute('data-ops-act'), opsBtn.getAttribute('data-id'));
        }
      });
    }

    var closeBackdrop = document.getElementById('order-detail-close');
    if (closeBackdrop) closeBackdrop.addEventListener('click', closeOrderDrawer);
  }

  window.AdminOpsHub = {
    open: async function (opts) {
      opts = opts || {};
      await loadOpsStats();
      if (opts.tab) {
        setTab(opts.tab);
        return;
      }
      if (opts.needsOnly) {
        applyNeedsActionFilter();
        return;
      }
      if (
        lastOpsStats &&
        (lastOpsStats.depositsPending || 0) > 0 &&
        (lastOpsStats.ordersPendingReview || 0) +
          (lastOpsStats.ordersAwaitingReceipt || 0) +
          (lastOpsStats.ordersApproved || 0) ===
          0 &&
        currentTab === 'orders'
      ) {
        setTab('deposits');
        return;
      }
      setTab(currentTab);
    },
    applyNeedsFilter: applyNeedsActionFilter,
    refresh: async function () {
      await loadOpsStats();
      loadCurrentTab();
    },
    loadStats: loadOpsStats,
  };

  bindOpsEvents();
})();
