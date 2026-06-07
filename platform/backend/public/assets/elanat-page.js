/**
 * مرکز اعلانات — پیام عمومی (API) + سفارش و کیف برای کاربر وارد‌شده
 */
(function () {
  var T = window.TabriziAuth;
  if (typeof T === 'undefined' || !T) return;

  var READ_KEY = 'tabrizi_notification_read_ids';

  function getReadSet() {
    try {
      var raw = localStorage.getItem(READ_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return new Set();
      return new Set(arr.filter(function (x) { return typeof x === 'string'; }));
    } catch (e) {
      return new Set();
    }
  }

  function saveReadSet(set) {
    try {
      var arr = Array.from(set).slice(-400);
      localStorage.setItem(READ_KEY, JSON.stringify(arr));
    } catch (e) {}
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function applyTheme(theme) {
    var root = document.documentElement;
    var themeIcon = document.getElementById('theme-icon');
    root.classList.toggle('dark', theme === 'dark');
    if (themeIcon) themeIcon.textContent = theme === 'dark' ? 'light_mode' : 'dark_mode';
  }

  window.toggleTheme = function () {
    var next = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
    localStorage.setItem('theme', next);
    applyTheme(next);
  };

  window.toggleMobileMenu = function () {
    var menu = document.getElementById('mobile-menu');
    var icon = document.getElementById('mobile-menu-icon');
    if (!menu) return;
    var isOpen = menu.classList.toggle('open');
    menu.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
    document.body.style.overflow = isOpen ? 'hidden' : '';
    if (icon) icon.textContent = isOpen ? 'close' : 'menu';
  };

  var TYPE_LABELS = {
    BUY_GOLD: 'خرید طلا',
    SELL_GOLD: 'فروش طلا',
    DEPOSIT: 'واریز به کیف',
    WITHDRAW: 'برداشت',
    CONVERT_RIAL_TO_GOLD: 'تبدیل ریال به طلا',
    CONVERT_GOLD_TO_RIAL: 'تبدیل طلا به ریال',
    TRANSFER_OUT: 'حواله خروجی',
    TRANSFER_IN: 'حواله ورودی',
    FEE: 'کارمزد',
    ADJUSTMENT: 'تعدیل',
  };

  function orderPayload(o) {
    var sideFa = o.side === 'SELL' ? 'فروش' : 'خرید';
    var st = o.uiStatus;
    var name = (o.instrument && o.instrument.nameFa) || 'محصول';
    var qty = T.formatGramFa(o.quantity);
    var rial = T.formatMoneyFa(o.totalRial) + ' ریال';
    var code = o.trackingCode || '—';

    var title;
    var desc;
    if (st === 'pending') {
      title = sideFa === 'خرید' ? 'درخواست خرید در انتظار بررسی' : 'درخواست فروش در انتظار بررسی';
      desc = name + ' · ' + qty + ' · کد پیگیری ' + code + ' · ' + rial;
    } else if (st === 'approved') {
      title = sideFa === 'خرید' ? 'خرید شما تأیید یا تسویه شد' : 'فروش شما تأیید یا تسویه شد';
      desc = name + ' · ' + qty + ' · ' + rial + ' · کد ' + code;
    } else {
      title = 'درخواست رد یا لغو شد';
      desc = name + ' · ' + sideFa + ' · کد ' + code;
    }

    var icon = sideFa === 'خرید' ? 'add_shopping_cart' : 'sell';
    var iconBg =
      st === 'cancelled'
        ? 'background:rgba(170,30,30,.15);color:var(--sell)'
        : sideFa === 'خرید'
          ? 'background:rgba(26,120,67,.12);color:var(--buy)'
          : 'background:rgba(170,30,30,.12);color:var(--sell)';

    return {
      rawId: 'order-' + o.id,
      type: 'order',
      sortKey: o.createdAt,
      title: title,
      desc: desc,
      timeFa: T.formatDateFa(o.createdAt),
      icon: icon,
      iconBg: iconBg,
    };
  }

  function ledgerPayload(tx) {
    var title = TYPE_LABELS[tx.type] || tx.type || 'تراکنش کیف';
    var bits = [];
    if (tx.amountRial) {
      var ar = Math.abs(Number(String(tx.amountRial).replace(/[^\d.-]/g, '')));
      if (ar) bits.push(T.formatMoneyFa(ar) + ' ریال');
    }
    if (tx.amountGoldGrams) {
      var ag = Math.abs(Number(String(tx.amountGoldGrams).replace(/[^\d.-]/g, '')));
      if (ag) bits.push(T.formatGramFa(ag));
    }
    if (tx.description) bits.push(tx.description);
    var desc = bits.slice(0, 3).join(' · ');

    var icon =
      tx.type === 'DEPOSIT'
        ? 'account_balance_wallet'
        : tx.type === 'WITHDRAW'
          ? 'payments'
          : String(tx.type || '').indexOf('GOLD') >= 0
            ? 'savings'
            : 'receipt_long';
    var iconBg =
      tx.type === 'DEPOSIT'
        ? 'background:rgba(45,200,112,.14);color:var(--buy)'
        : 'background:rgba(37,99,235,.12);color:var(--info)';

    return {
      rawId: 'ledger-' + tx.id,
      type: 'wallet',
      sortKey: tx.createdAt,
      title: title,
      desc: desc || 'به‌روزرسانی موجودی کیف',
      timeFa: T.formatDateFa(tx.createdAt),
      icon: icon,
      iconBg: iconBg,
    };
  }

  function announcementPayload(a) {
    var title = (a.title && String(a.title).trim()) || 'اعلان طلای تبریزی';
    var desc = String(a.body || '').trim();
    return {
      rawId: 'ann-' + a.id,
      type: 'announcement',
      sortKey: a.createdAt || new Date().toISOString(),
      title: title,
      desc: desc,
      timeFa: a.createdAt ? T.formatDateFa(a.createdAt) : '',
      icon: 'campaign',
      iconBg: 'background:rgba(201,168,76,.18);color:var(--primary)',
    };
  }

  var activeFilter = 'all';

  function normalize(value) {
    return String(value || '')
      .replace(/ي/g, 'ی')
      .replace(/ك/g, 'ک')
      .toLowerCase()
      .trim();
  }

  function updateUnreadCount() {
    var unread = 0;
    document.querySelectorAll('#notification-list .notification-item').forEach(function (item) {
      if (item.dataset.read === 'false') unread++;
    });
    var fa = T.formatNumberFa(unread, 0);
    var stat = document.getElementById('unread-stat');
    var count = document.getElementById('header-notification-count');
    if (stat) stat.textContent = fa;
    if (count) {
      count.textContent = fa;
      count.classList.toggle('hidden', unread === 0);
      count.classList.toggle('flex', unread > 0);
    }
  }

  function updateStats() {
    var nOrder = 0;
    var nWallet = 0;
    var nAnn = 0;
    document.querySelectorAll('#notification-list .notification-item').forEach(function (el) {
      var t = el.dataset.type;
      if (t === 'order') nOrder++;
      else if (t === 'wallet') nWallet++;
      else if (t === 'announcement') nAnn++;
    });
    var e1 = document.getElementById('stat-order-count');
    var e2 = document.getElementById('stat-wallet-count');
    var e3 = document.getElementById('stat-announce-count');
    if (e1) e1.textContent = T.formatNumberFa(nOrder, 0);
    if (e2) e2.textContent = T.formatNumberFa(nWallet, 0);
    if (e3) e3.textContent = T.formatNumberFa(nAnn, 0);
  }

  function applyFilters() {
    var searchInput = document.getElementById('notification-search');
    var query = normalize(searchInput && searchInput.value);
    var empty = document.getElementById('notification-empty');
    var visible = 0;
    document.querySelectorAll('#notification-list .notification-item').forEach(function (item) {
      var haystack = normalize(
        (item.querySelector('h2') && item.querySelector('h2').textContent) +
          ' ' +
          (item.querySelector('p') && item.querySelector('p').textContent),
      );
      var matchesFilter =
        activeFilter === 'all' ||
        (activeFilter === 'unread' ? item.dataset.read === 'false' : item.dataset.type === activeFilter);
      var matchesSearch = !query || haystack.indexOf(query) > -1;
      var show = matchesFilter && matchesSearch;
      item.classList.toggle('hidden', !show);
      if (show) visible++;
    });
    var hasBase =
      document.getElementById('notification-list').getAttribute('data-has-items') === '1';
    if (empty) {
      if (!hasBase) empty.classList.add('hidden');
      else empty.classList.toggle('hidden', visible > 0);
    }
  }

  function buildList(rows, readSet) {
    var listEl = document.getElementById('notification-list');
    if (!listEl) return;

    listEl.innerHTML = '';

    rows.forEach(function (it) {
      var isRead = readSet.has(it.rawId);
      var art = document.createElement('article');
      art.className =
        'notification-item notification-card rounded-[22px] p-4 cursor-pointer' +
        (isRead ? ' is-read' : '');
      art.dataset.type = it.type;
      art.dataset.read = isRead ? 'true' : 'false';
      art.dataset.rawId = it.rawId;

      art.innerHTML =
        '<div class="flex items-start gap-3">' +
        '<span class="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style="' +
        it.iconBg +
        '">' +
        '<span class="material-symbols-outlined icon-fill">' +
        escapeHtml(it.icon) +
        '</span></span>' +
        '<div class="min-w-0 flex-1">' +
        '<div class="flex items-start justify-between gap-3">' +
        '<h2 class="font-black">' +
        escapeHtml(it.title) +
        '</h2>' +
        (isRead
          ? ''
          : '<span class="unread-dot w-2.5 h-2.5 rounded-full mt-2 shrink-0" style="background:var(--primary);"></span>') +
        '</div>' +
        '<p class="text-sm leading-7 mt-1" style="color:var(--text-muted);">' +
        escapeHtml(it.desc) +
        '</p>' +
        '<div class="text-xs mt-2" style="color:var(--text-muted);">' +
        escapeHtml(it.timeFa) +
        '</div>' +
        '</div></div>';

      art.addEventListener('click', function () {
        readSet.add(it.rawId);
        saveReadSet(readSet);
        art.dataset.read = 'true';
        art.classList.add('is-read');
        var dot = art.querySelector('.unread-dot');
        if (dot) dot.remove();
        updateUnreadCount();
        applyFilters();
        openModal(art);
      });

      listEl.appendChild(art);
    });
  }

  function openModal(item) {
    var modal = document.getElementById('notification-modal');
    var title = document.getElementById('notification-modal-title');
    var time = document.getElementById('notification-modal-time');
    var desc = document.getElementById('notification-modal-desc');
    var btn = document.getElementById('notification-modal-action');
    if (!modal || !item) return;
    var h2 = item.querySelector('h2');
    var p = item.querySelector('p');
    var tEl = item.querySelector('.text-xs.mt-2');
    if (title) title.textContent = (h2 && h2.textContent) || 'جزئیات اعلان';
    if (time) time.textContent = (tEl && tEl.textContent) || '';
    if (desc) desc.textContent = (p && p.textContent) || '';

    var typ = item.dataset.type;
    var href = '';
    var label = '';
    if (typ === 'order') {
      href = 'dr.html';
      label = 'پیگیری درخواست‌ها';
    } else if (typ === 'wallet') {
      href = 'kif.html';
      label = 'مشاهده کیف پول';
    } else if (typ === 'announcement') {
      href = 'asli.html';
      label = 'رفتن به خانه';
    }
    if (btn) {
      if (href) {
        btn.href = href;
        btn.textContent = label;
        btn.classList.remove('hidden');
      } else {
        btn.classList.add('hidden');
      }
    }
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  window.closeNotificationModal = function () {
    var modal = document.getElementById('notification-modal');
    if (modal) modal.classList.remove('open');
    document.body.style.overflow = '';
  };

  window.markAllRead = function () {
    var readSet = getReadSet();
    document.querySelectorAll('#notification-list .notification-item').forEach(function (item) {
      if (item.dataset.rawId) readSet.add(item.dataset.rawId);
      item.dataset.read = 'true';
      item.classList.add('is-read');
      var dot = item.querySelector('.unread-dot');
      if (dot) dot.remove();
    });
    saveReadSet(readSet);
    updateUnreadCount();
    applyFilters();
  };

  document.addEventListener('DOMContentLoaded', async function () {
    applyTheme(localStorage.getItem('theme') === 'dark' ? 'dark' : 'light');

    document.querySelectorAll('.notification-filter').forEach(function (button) {
      button.addEventListener('click', function () {
        document.querySelectorAll('.notification-filter').forEach(function (item) {
          item.classList.toggle('active', item === button);
        });
        activeFilter = button.dataset.filter || 'all';
        applyFilters();
      });
    });

    var searchInput = document.getElementById('notification-search');
    if (searchInput) searchInput.addEventListener('input', applyFilters);

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') window.closeNotificationModal();
    });

    var readSet = getReadSet();
    var rows = [];
    var loadFailed = false;

    try {
      var announcements = await T.fetchAnnouncementsActive(40);
      if (Array.isArray(announcements)) {
        announcements.forEach(function (a) {
          rows.push(announcementPayload(a));
        });
      }
    } catch (e) {
      loadFailed = true;
      console.warn(e);
    }

    var loggedIn = T.isLoggedIn();
    if (loggedIn) {
      try {
        await T.fetchMe();
        T.applyUserToPage(T.getStoredUser());
        await T.refreshWallet();
      } catch (e) {}

      try {
        var orders = await T.fetchOrders();
        if (Array.isArray(orders)) {
          orders.forEach(function (o) {
            rows.push(orderPayload(o));
          });
        }
      } catch (e) {}

      try {
        var txs = await T.fetchWalletTransactions(40);
        if (Array.isArray(txs)) {
          txs.forEach(function (tx) {
            rows.push(ledgerPayload(tx));
          });
        }
      } catch (e) {}
    }

    rows.sort(function (a, b) {
      return String(b.sortKey).localeCompare(String(a.sortKey));
    });

    buildList(rows, readSet);

    var listRoot = document.getElementById('notification-list');
    if (listRoot) listRoot.setAttribute('data-has-items', rows.length > 0 ? '1' : '0');

    document.querySelectorAll('#notification-list .notification-item').forEach(function (el) {
      if (readSet.has(el.dataset.rawId)) {
        el.dataset.read = 'true';
        el.classList.add('is-read');
        var d = el.querySelector('.unread-dot');
        if (d) d.remove();
      }
    });

    updateUnreadCount();
    updateStats();
    activeFilter = 'all';
    document.querySelectorAll('.notification-filter').forEach(function (b) {
      b.classList.toggle('active', (b.dataset.filter || '') === 'all');
    });
    applyFilters();

    var guestBanner = document.getElementById('elanat-guest-hint');
    if (guestBanner) guestBanner.classList.toggle('hidden', loggedIn);

    var errBox = document.getElementById('elanat-load-error');
    var errDesc = document.getElementById('elanat-load-error-desc');
    if (errBox) {
      if (rows.length === 0) errBox.classList.remove('hidden');
      else errBox.classList.add('hidden');
      if (loadFailed && errDesc) {
        errDesc.textContent =
          'اتصال به سرور برقرار نشد. بک‌اند را اجرا کنید (backend: npm run start:dev).';
      } else if (errDesc && rows.length === 0) {
        errDesc.textContent =
          'هنوز اعلان فعالی از طرف مدیریت ثبت نشده است. برای ورود پیام عمومی از پنل مدیریت استفاده کنید.';
      }
    }

    var sk = document.getElementById('page-skeleton');
    if (sk) sk.classList.add('is-hidden');
  });
})();
