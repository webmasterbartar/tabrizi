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
  };

  var ROLE_FA = {
    USER: 'کاربر',
    ADMIN: 'مدیر',
    SUPER_ADMIN: 'مدیر ارشد',
  };

  var PANEL_TITLES = {
    dashboard: 'داشبورد',
    orders: 'کارها',
    users: 'کاربران',
    products: 'محصولات',
    announcements: 'اعلان‌ها',
    site: 'سایت کاربران',
  };

  var MORE_PANELS = { products: 1, announcements: 1, site: 1 };

  var currentPanel = 'dashboard';

  function showToast(msg, isError) {
    var el = document.getElementById('admin-toast');
    if (!el) return;
    el.textContent = msg;
    el.className =
      'fixed top-4 left-4 right-4 md:left-auto md:right-4 md:w-96 z-50 px-4 py-3 rounded-lg text-sm border ' +
      (isError ? 'admin-toast--err' : 'admin-toast--ok');
    el.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () {
      el.classList.add('hidden');
    }, 4000);
  }

  function closeAdminOverlays() {
    var sidebar = document.getElementById('admin-sidebar');
    var backdrop = document.getElementById('admin-sidebar-backdrop');
    var sheet = document.getElementById('admin-more-sheet');
    if (sidebar) sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('open');
    if (sheet) sheet.classList.remove('open');
    document.body.style.overflow = '';
  }

  function openMoreSheet() {
    var sheet = document.getElementById('admin-more-sheet');
    if (sheet) sheet.classList.add('open');
  }

  function syncNavUi(name) {
    document.querySelectorAll('.admin-nav').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-panel') === name);
    });
    document.querySelectorAll('.admin-bottom-btn[data-panel]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-panel') === name);
    });
    document.querySelectorAll('.admin-more-link').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-panel') === name);
    });
    var moreBtn = document.getElementById('admin-more-open');
    if (moreBtn) moreBtn.classList.toggle('active', !!MORE_PANELS[name]);
  }

  function switchPanel(name, opts) {
    opts = opts || {};
    currentPanel = name;
    closeAdminOverlays();
    document.querySelectorAll('.admin-panel').forEach(function (p) {
      p.classList.add('hidden-panel');
    });
    var panel = document.getElementById('panel-' + name);
    if (panel) panel.classList.remove('hidden-panel');
    syncNavUi(name);
    var titleEl = document.getElementById('panel-title');
    if (titleEl) titleEl.textContent = PANEL_TITLES[name] || name;
    if (name === 'dashboard') loadDashboard();
    if (name === 'orders' && window.AdminOpsHub) {
      window.AdminOpsHub.open({
        needsOnly: !!opts.needsOnly,
        tab: opts.opsTab || undefined,
      });
    }
    if (name === 'users') {
      closeUserDetailOverlay();
      loadUsers();
    }
    if (name === 'products') loadProducts();
    if (name === 'announcements') loadAnnouncements();
    if (name === 'site') loadSitePanel();
  }

  function closeUserDetailOverlay() {
    var box = document.getElementById('user-detail');
    if (box) box.classList.remove('user-detail--drawer');
  }

  function updateAnnouncementPreview(text) {
    var boxes = [
      document.getElementById('ann-live-preview'),
      document.getElementById('dash-ann-preview'),
    ];
    boxes.forEach(function (el) {
      if (el) el.textContent = text || 'اعلان فعالی ثبت نشده است.';
    });
  }

  async function loadPublicPreviews() {
    try {
      var anns = await api.fetchAnnouncementsActive();
      if (anns && anns.length) {
        var a = anns[0];
        updateAnnouncementPreview(a.title ? a.title + ' — ' + a.body : a.body);
      } else {
        updateAnnouncementPreview('اعلان فعالی نیست — از بخش اعلان‌ها یکی را فعال کنید.');
      }
    } catch (e) {
      updateAnnouncementPreview('خطا در خواندن اعلان');
    }
    try {
      var prices = await api.fetchPrices();
      var ul = document.getElementById('dash-price-preview');
      if (ul && Array.isArray(prices)) {
        ul.innerHTML = prices
          .slice(0, 5)
          .map(function (p) {
            if (!p.price) return '';
            return (
              '<li><b class="text-on-surface">' +
              p.nameFa +
              '</b> — ' +
              api.formatGoldBuySellLine(p.price.buy, p.price.sell, p) +
              '</li>'
            );
          })
          .join('') || '<li>قیمتی ثبت نشده</li>';
      }
    } catch (e) {}
  }

  async function loadSitePanel() {
    var box = document.getElementById('site-publish-status');
    if (!box) return;
    box.innerHTML = 'در حال بارگذاری…';
    try {
      var anns = await api.fetchAnnouncementsActive();
      var prices = await api.fetchPrices();
      var activeProducts = (prices || []).filter(function (p) {
        return p.isActive !== false && p.price;
      });
      box.innerHTML =
        '<p class="flex items-center gap-2"><span class="badge badge-ok">اعلان</span> ' +
        (anns.length ? '۱ اعلان فعال روی صفحه اصلی' : 'بدون اعلان فعال') +
        '</p>' +
        '<p class="flex items-center gap-2"><span class="badge badge-ok">قیمت</span> ' +
        activeProducts.length +
        ' محصول با قیمت در سایت</p>' +
        '<p class="text-xs mt-2">آخرین به‌روزرسانی: ' +
        new Date().toLocaleString('fa-IR') +
        '</p>';
    } catch (e) {
      box.innerHTML = '<p class="text-error">سرور در دسترس نیست</p>';
    }
  }

  function setPendingBadge(count) {
    var n = Number(count) || 0;
    var badge = document.getElementById('nav-pending-badge');
    var badgeMobile = document.getElementById('nav-pending-badge-mobile');
    var alert = document.getElementById('dash-alert-pending');
    var text = document.getElementById('dash-pending-text');
    [badge, badgeMobile].forEach(function (el) {
      if (!el) return;
      if (n > 0) {
        el.textContent = api.formatNumberFa(n, 0);
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    });
    if (alert) alert.classList.toggle('hidden', n === 0);
    if (text) text.textContent = api.formatNumberFa(n, 0) + ' مورد در صف کار';
  }

  async function refreshAll() {
    showToast('در حال به‌روزرسانی…');
    await loadDashboard();
    if (currentPanel === 'orders' && window.AdminOpsHub) await window.AdminOpsHub.refresh();
    if (currentPanel === 'users') await loadUsers();
    if (currentPanel === 'products') await loadProducts();
    if (currentPanel === 'announcements') await loadAnnouncements();
    if (currentPanel === 'site') await loadSitePanel();
    showToast('داده‌ها به‌روز شد');
  }

  var CATEGORY_FA = { GOLD: 'طلا', COIN: 'سکه', BAR: 'شمش', OTHER: 'سایر' };
  var UNIT_FA = { GRAM: 'گرم', COUNT: 'عدد' };

  async function loadProducts() {
    var list = document.getElementById('products-list');
    if (!list) return;
    list.innerHTML = '<p class="text-outline text-sm">در حال بارگذاری…</p>';
    try {
      var items = await api.adminListInstruments();
      if (!items.length) {
        list.innerHTML = '<p class="text-outline text-sm">محصولی نیست</p>';
        return;
      }
      list.innerHTML = items
        .map(function (p) {
          var priceLine = p.price
            ? api.formatGoldBuySellLine(p.price.buy, p.price.sell, p)
            : '—';
          return (
            '<article class="bg-surface-container border border-outline/20 rounded-xl p-4" data-product-id="' +
            p.id +
            '">' +
            '<div class="flex flex-wrap justify-between gap-2 mb-3">' +
            '<div><b class="text-on-surface">' +
            p.nameFa +
            '</b><span class="text-xs text-outline block mt-1">' +
            p.slug +
            ' · ' +
            (CATEGORY_FA[p.category] || p.category) +
            ' · ' +
            (UNIT_FA[p.unit] || p.unit) +
            (p.isActive ? '' : ' · غیرفعال') +
            '</span></div>' +
            '<label class="text-xs flex items-center gap-1"><input type="checkbox" class="prod-active" ' +
            (p.isActive ? 'checked' : '') +
            '/> نمایش در سایت</label>' +
            '</div>' +
            '<p class="text-xs text-outline mb-2">' +
            priceLine +
            '</p>' +
            '<div class="grid sm:grid-cols-3 gap-2">' +
            '<input type="text" class="prod-buy bg-surface-high border border-outline/40 rounded px-2 py-1 text-sm" placeholder="قیمت خرید" value="' +
            (p.price ? p.price.buy : '') +
            '"/>' +
            '<input type="text" class="prod-sell bg-surface-high border border-outline/40 rounded px-2 py-1 text-sm" placeholder="قیمت فروش" value="' +
            (p.price ? p.price.sell : '') +
            '"/>' +
            '<button type="button" class="prod-save px-3 py-1 rounded bg-primary text-black text-sm font-medium">به‌روز قیمت</button>' +
            '</div>' +
            '<div class="flex flex-wrap gap-2 mt-3 pt-3 border-t border-outline/20">' +
            '<a href="qeimat.html" target="_blank" rel="noopener" class="text-xs text-primary font-semibold">مشاهده در سایت</a>' +
            '<button type="button" class="prod-toggle-active text-xs ' +
            (p.isActive ? 'text-outline' : 'text-tertiary') +
            '">' +
            (p.isActive ? 'غیرفعال کردن' : 'فعال‌سازی') +
            '</button>' +
            '</div></article>'
          );
        })
        .join('');
    } catch (e) {
      var hint =
        e.message && e.message.indexOf('Failed to fetch') >= 0
          ? 'سرور خاموش است. در ترمینال: cd backend && npm run start:dev'
          : e.message || 'خطا';
      list.innerHTML = '<p class="text-error text-sm">' + hint + '</p>';
    }
  }

  async function loadDashboard() {
    try {
      var s = await api.adminDashboardStats();
      document.querySelectorAll('[data-stat]').forEach(function (el) {
        var key = el.getAttribute('data-stat');
        var val = s[key];
        if (val == null) return;
        if (key === 'totalBalanceRial') {
          el.textContent = api.formatMoneyFa(val);
        } else if (key === 'totalBalanceGoldGrams') {
          el.textContent = api.formatGramFa(val);
        } else {
          el.textContent = api.formatNumberFa(val, 0);
        }
      });
      var list = document.getElementById('integrations-list');
      if (list && s.integrations) {
        list.innerHTML =
          '<li>API قیمت طلا: ' +
          (s.integrations.priceApi ? '✓ پیکربندی شده' : '✗ غیرفعال') +
          '</li><li>API حسابداری: ' +
          (s.integrations.accountingApi ? '✓ پیکربندی شده' : '✗ غیرفعال') +
          '</li>';
      }
      setPendingBadge(s.operationsNeedsAction != null ? s.operationsNeedsAction : s.ordersPending);
      var dashDep = document.getElementById('dash-deposits-btn');
      if (dashDep) dashDep.classList.toggle('hidden', !(s.depositsPending > 0));
      await loadPublicPreviews();
    } catch (e) {
      showToast(e.message || 'خطا در بارگذاری داشبورد', true);
    }
  }

  var selectedUserId = null;

  async function loadUsers(search) {
    var tbody = document.getElementById('users-tbody');
    tbody.innerHTML = '<tr><td colspan="3" class="p-4 text-center text-outline">…</td></tr>';
    try {
      var users = await api.adminListUsers(search, 80);
      if (!users.length) {
        tbody.innerHTML = '<tr><td colspan="3" class="p-4 text-center text-outline">کاربری نیست</td></tr>';
        return;
      }
      tbody.innerHTML = users
        .map(function (u) {
          var rial = u.wallet ? api.formatMoneyFa(u.wallet.balanceRial) : '—';
          return (
            '<tr class="border-t border-outline/10 hover:bg-white/5 cursor-pointer user-row" data-user-id="' +
            u.id +
            '">' +
            '<td class="p-3" data-label="شماره">' +
            api.formatPhoneFa(u.phone) +
            '</td>' +
            '<td class="p-3" data-label="نقش">' +
            (ROLE_FA[u.role] || u.role) +
            (u.isActive ? '' : ' · غیرفعال') +
            '</td>' +
            '<td class="p-3 text-xs" data-label="کیف">' +
            rial +
            '</td></tr>'
          );
        })
        .join('');
    } catch (e) {
      tbody.innerHTML = '<tr><td colspan="3" class="p-4 text-error">' + (e.message || 'خطا') + '</td></tr>';
    }
  }

  async function showUserDetail(userId) {
    selectedUserId = userId;
    var box = document.getElementById('user-detail');
    box.classList.add('user-detail--drawer');
    box.innerHTML =
      '<div id="user-detail-close-bar" class="flex justify-end mb-2"><button type="button" id="user-detail-close" class="btn-ghost text-sm">بستن</button></div>در حال بارگذاری…';
    try {
      var u = await api.adminGetUser(userId);
      var html =
        '<div class="text-on-surface space-y-3">' +
        '<p><strong>' +
        (u.fullName || 'بدون نام') +
        '</strong><br/><span class="text-outline">' +
        api.formatPhoneFa(u.phone) +
        ' · ' +
        (ROLE_FA[u.role] || u.role) +
        '</span></p>';
      if (u.wallet) {
        html +=
          '<p>کیف: ' +
          api.formatGramFa(u.wallet.balanceGoldGrams) +
          ' · ' +
          api.formatMoneyFa(u.wallet.balanceRial) +
          ' ریال</p>';
      }
      html +=
        '<div class="flex flex-wrap gap-2">' +
        '<select id="user-role-select" class="bg-surface-high border border-outline/40 rounded px-2 py-1 text-sm">' +
        ['USER', 'ADMIN', 'SUPER_ADMIN']
          .map(function (r) {
            return (
              '<option value="' +
              r +
              '"' +
              (u.role === r ? ' selected' : '') +
              '>' +
              (ROLE_FA[r] || r) +
              '</option>'
            );
          })
          .join('') +
        '</select>' +
        '<label class="text-sm flex items-center gap-1"><input type="checkbox" id="user-active-cb"' +
        (u.isActive ? ' checked' : '') +
        '/> فعال</label>' +
        '<button type="button" id="user-save-btn" class="px-3 py-1 rounded bg-primary text-black text-sm">ذخیره نقش</button>' +
        '</div>' +
        '<div class="border-t border-outline/20 pt-3">' +
        '<p class="mb-2 font-medium text-on-surface">واریز دستی ریالی</p>' +
        '<div class="flex gap-2 flex-wrap">' +
        '<input type="text" id="deposit-amount" placeholder="مبلغ ریال" class="bg-surface-high border border-outline/40 rounded px-2 py-1 text-sm flex-1 min-w-[120px]"/>' +
        '<button type="button" id="deposit-btn" class="px-3 py-1 rounded bg-tertiary/20 text-tertiary text-sm">واریز</button>' +
        '</div></div>';
      if (u.recentOrders && u.recentOrders.length) {
        html += '<p class="font-medium mt-3">آخرین سفارش‌ها</p><ul class="text-xs space-y-1">';
        u.recentOrders.forEach(function (o) {
          html +=
            '<li>' +
            o.trackingCode +
            ' — ' +
            (STATUS_FA[o.status] || o.status) +
            ' — ' +
            api.formatMoneyFa(o.totalRial) +
            '</li>';
        });
        html += '</ul>';
      }
      html += '</div>';
      box.innerHTML =
        '<div id="user-detail-close-bar" class="flex justify-end mb-2"><button type="button" id="user-detail-close" class="btn-ghost text-sm">بستن</button></div>' +
        html;

      document.getElementById('user-save-btn').addEventListener('click', async function () {
        try {
          await api.adminUpdateUser(userId, {
            role: document.getElementById('user-role-select').value,
            isActive: document.getElementById('user-active-cb').checked,
          });
          showToast('کاربر به‌روز شد');
          loadUsers(document.getElementById('users-search').value);
        } catch (e) {
          showToast(e.message, true);
        }
      });

      document.getElementById('deposit-btn').addEventListener('click', async function () {
        var raw = digitsRial(document.getElementById('deposit-amount').value);
        if (!raw) {
          showToast('مبلغ را وارد کنید', true);
          return;
        }
        try {
          await api.adminDepositUser(userId, raw, 'واریز دستی مدیر');
          showToast('واریز انجام شد');
          showUserDetail(userId);
          loadUsers(document.getElementById('users-search').value);
        } catch (e) {
          showToast(e.message, true);
        }
      });
    } catch (e) {
      box.textContent = e.message || 'خطا';
    }
  }

  async function loadAnnouncements() {
    var list = document.getElementById('announcements-list');
    list.innerHTML = '<li class="text-outline text-sm">…</li>';
    try {
      var items = await api.adminListAnnouncements();
      if (!items.length) {
        list.innerHTML = '<li class="text-outline text-sm">اعلانی ثبت نشده</li>';
        return;
      }
      list.innerHTML = items
        .map(function (a) {
          return (
            '<li class="bg-surface-container border border-outline/20 rounded-lg p-3 flex justify-between gap-2 items-start" data-body-text="' +
            encodeURIComponent(a.body) +
            '">' +
            '<div><p class="font-medium">' +
            (a.title || 'بدون عنوان') +
            '</p><p class="text-sm text-outline mt-1">' +
            a.body +
            '</p><p class="text-xs mt-2 ' +
            (a.isActive ? 'text-tertiary' : 'text-error') +
            '">' +
            (a.isActive ? '✓ در سایت نمایش داده می‌شود' : '✗ در سایت مخفی') +
            '</p></div>' +
            '<div class="flex flex-col gap-1 shrink-0">' +
            '<button type="button" class="ann-edit text-xs text-primary" data-id="' +
            a.id +
            '" data-title="' +
            (a.title || '').replace(/"/g, '&quot;') +
            '" data-body="' +
            a.body.replace(/"/g, '&quot;') +
            '" data-active="' +
            a.isActive +
            '">ویرایش</button>' +
            '<button type="button" class="ann-del text-xs text-error" data-id="' +
            a.id +
            '">حذف</button>' +
            '</div></li>'
          );
        })
        .join('');
    } catch (e) {
      list.innerHTML = '<li class="text-error">' + (e.message || 'خطا') + '</li>';
    }
  }

  function bindAnnouncementPreviewInputs() {
    function syncPreviewFromForm() {
      var title = document.getElementById('ann-title').value.trim();
      var body = document.getElementById('ann-body').value.trim();
      var active = document.getElementById('ann-active').checked;
      if (!active) {
        updateAnnouncementPreview('(غیرفعال — در سایت نمایش داده نمی‌شود)');
        return;
      }
      updateAnnouncementPreview(title ? title + ' — ' + body : body || 'متن اعلان را بنویسید…');
    }
    ['ann-title', 'ann-body', 'ann-active'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('input', syncPreviewFromForm);
      if (el) el.addEventListener('change', syncPreviewFromForm);
    });
  }

  function updateAdminThemeUI() {
    var dark = document.documentElement.classList.contains('dark');
    var icon = document.getElementById('admin-theme-icon');
    if (icon) icon.textContent = dark ? 'light_mode' : 'dark_mode';
  }

  function toggleAdminTheme() {
    var isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    updateAdminThemeUI();
  }

  function bindEvents() {
    updateAdminThemeUI();
    var themeBtn = document.getElementById('admin-theme-btn');
    if (themeBtn) themeBtn.addEventListener('click', toggleAdminTheme);

    function digitsRial(raw) {
      return api.toEnglishDigits(String(raw || '')).replace(/[^\d]/g, '');
    }

    function gotoFromBtn(btn) {
      var panel = btn.getAttribute('data-goto-panel') || btn.getAttribute('data-panel');
      if (!panel) return;
      var preset = btn.getAttribute('data-ops-preset') || '';
      var opts = {};
      if (preset === 'needs') opts.needsOnly = true;
      if (preset === 'deposits') opts.opsTab = 'deposits';
      if (preset === 'withdrawals') opts.opsTab = 'withdrawals';
      switchPanel(panel, opts);
    }

    document.querySelectorAll('[data-goto-panel]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        gotoFromBtn(btn);
      });
    });
    var refreshAllBtn = document.getElementById('btn-refresh-all');
    if (refreshAllBtn) refreshAllBtn.addEventListener('click', refreshAll);
    var refreshHeader = document.getElementById('btn-refresh-header');
    if (refreshHeader) refreshHeader.addEventListener('click', refreshAll);
    var refreshMobile = document.getElementById('btn-refresh-mobile');
    if (refreshMobile) refreshMobile.addEventListener('click', function () {
      refreshAll();
      closeAdminOverlays();
    });
    bindAnnouncementPreviewInputs();

    document.querySelectorAll('.admin-nav').forEach(function (btn) {
      btn.addEventListener('click', function () {
        gotoFromBtn(btn);
        closeAdminOverlays();
      });
    });
    document.querySelectorAll('.admin-bottom-btn[data-panel]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        gotoFromBtn(btn);
      });
    });
    document.querySelectorAll('.admin-more-link').forEach(function (btn) {
      btn.addEventListener('click', function () {
        gotoFromBtn(btn);
        closeAdminOverlays();
      });
    });

    var menuBtn = document.getElementById('admin-menu-btn');
    var sidebarBackdrop = document.getElementById('admin-sidebar-backdrop');
    if (menuBtn) {
      menuBtn.addEventListener('click', function () {
        var sidebar = document.getElementById('admin-sidebar');
        if (sidebar) sidebar.classList.add('open');
        if (sidebarBackdrop) sidebarBackdrop.classList.add('open');
      });
    }
    if (sidebarBackdrop) {
      sidebarBackdrop.addEventListener('click', closeAdminOverlays);
    }
    var moreOpen = document.getElementById('admin-more-open');
    var moreClose = document.getElementById('admin-more-close');
    if (moreOpen) moreOpen.addEventListener('click', openMoreSheet);
    if (moreClose) moreClose.addEventListener('click', closeAdminOverlays);

    document.addEventListener('click', function (e) {
      if (e.target.id === 'user-detail-close') closeUserDetailOverlay();
    });
    document.getElementById('users-search-btn').addEventListener('click', function () {
      loadUsers(document.getElementById('users-search').value);
    });
    document.getElementById('users-tbody').addEventListener('click', function (e) {
      var row = e.target.closest('.user-row');
      if (!row) return;
      showUserDetail(row.getAttribute('data-user-id'));
    });
    document.getElementById('product-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var slug = document.getElementById('prod-slug').value.trim().toLowerCase();
      var buy = digitsRial(document.getElementById('prod-buy').value);
      var sell = digitsRial(document.getElementById('prod-sell').value);
      var body = {
        slug: slug,
        nameFa: document.getElementById('prod-name').value.trim(),
        category: document.getElementById('prod-category').value,
        unit: document.getElementById('prod-unit').value,
      };
      if (buy && sell) {
        body.buyPrice = buy;
        body.sellPrice = sell;
      }
      try {
        await api.adminCreateInstrument(body);
        showToast('محصول اضافه شد');
        document.getElementById('product-form').reset();
        loadProducts();
      } catch (err) {
        showToast(err.message, true);
      }
    });
    document.getElementById('products-list').addEventListener('change', async function (e) {
      if (!e.target.classList.contains('prod-active')) return;
      var card = e.target.closest('[data-product-id]');
      if (!card) return;
      var id = card.getAttribute('data-product-id');
      try {
        await api.adminUpdateInstrument(id, { isActive: e.target.checked });
        showToast(e.target.checked ? 'محصول در سایت نمایش داده می‌شود' : 'محصول از سایت مخفی شد');
        loadProducts();
      } catch (err) {
        showToast(err.message, true);
        e.target.checked = !e.target.checked;
      }
    });
    document.getElementById('products-list').addEventListener('click', async function (e) {
      var card = e.target.closest('[data-product-id]');
      if (!card) return;
      var id = card.getAttribute('data-product-id');
      if (e.target.classList.contains('prod-active')) return;
      if (e.target.classList.contains('prod-toggle-active')) {
        var cb = card.querySelector('.prod-active');
        if (cb) {
          cb.checked = !cb.checked;
          cb.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return;
      }
      if (e.target.classList.contains('prod-save')) {
        var buy = digitsRial(card.querySelector('.prod-buy').value);
        var sell = digitsRial(card.querySelector('.prod-sell').value);
        if (!buy || !sell) {
          showToast('قیمت خرید و فروش را وارد کنید', true);
          return;
        }
        try {
          await api.adminSetInstrumentPrice(id, { buyPrice: buy, sellPrice: sell });
          showToast('قیمت در سایت به‌روز شد');
          loadProducts();
          loadPublicPreviews();
        } catch (err) {
          showToast(err.message, true);
        }
      }
    });
    document.getElementById('announcement-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var editId = document.getElementById('ann-edit-id').value;
      var body = {
        title: document.getElementById('ann-title').value || undefined,
        body: document.getElementById('ann-body').value,
        isActive: document.getElementById('ann-active').checked,
      };
      try {
        if (editId) {
          await api.adminUpdateAnnouncement(editId, body);
        } else {
          await api.adminCreateAnnouncement(body);
        }
        showToast('ذخیره شد و در سایت منتشر شد');
        document.getElementById('announcement-form').reset();
        document.getElementById('ann-edit-id').value = '';
        document.getElementById('ann-cancel').classList.add('hidden');
        loadAnnouncements();
        loadPublicPreviews();
      } catch (err) {
        showToast(err.message, true);
      }
    });
    document.getElementById('ann-cancel').addEventListener('click', function () {
      document.getElementById('announcement-form').reset();
      document.getElementById('ann-edit-id').value = '';
      document.getElementById('ann-cancel').classList.add('hidden');
    });
    document.getElementById('announcements-list').addEventListener('click', async function (e) {
      if (e.target.classList.contains('ann-edit')) {
        var row = e.target.closest('li');
        document.getElementById('ann-edit-id').value = e.target.getAttribute('data-id');
        document.getElementById('ann-title').value = e.target.getAttribute('data-title') || '';
        var bodyFromData = e.target.getAttribute('data-body') || '';
        if (row && row.dataset.bodyText) {
          try {
            bodyFromData = decodeURIComponent(row.dataset.bodyText);
          } catch (err) {
            bodyFromData = row.dataset.bodyText;
          }
        }
        document.getElementById('ann-body').value = bodyFromData;
        document.getElementById('ann-active').checked = e.target.getAttribute('data-active') === 'true';
        document.getElementById('ann-cancel').classList.remove('hidden');
        document.getElementById('ann-body').dispatchEvent(new Event('input'));
        return;
      }
      if (e.target.classList.contains('ann-del')) {
        if (!confirm('حذف شود؟')) return;
        try {
          await api.adminDeleteAnnouncement(e.target.getAttribute('data-id'));
          showToast('حذف شد');
          loadAnnouncements();
        } catch (err) {
          showToast(err.message, true);
        }
      }
    });
    function doLogout() {
      api.logout();
    }
    document.getElementById('admin-logout').addEventListener('click', doLogout);
    document.getElementById('admin-logout-mobile').addEventListener('click', doLogout);
  }

  window.AdminPage = {
    showToast: showToast,
    loadDashboard: loadDashboard,
    switchPanel: switchPanel,
  };

  document.addEventListener('DOMContentLoaded', async function () {
    try {
      await api.apiFetch('/health', { skipAuth: true });
    } catch (e) {
      showToast(
        'سرور روشن نیست. در ترمینال: cd backend سپس npm run start:dev — بعد http://localhost:3000/admin.html',
        true,
      );
      return;
    }
    var user = await api.requireAdmin();
    if (!user) return;
    var userLine = (user.fullName || user.phone) + ' · ' + (ROLE_FA[user.role] || user.role);
    var label = document.getElementById('admin-user-label');
    if (label) label.textContent = userLine;
    var labelMobile = document.getElementById('admin-user-label-mobile');
    if (labelMobile) labelMobile.textContent = userLine;
    bindEvents();
    switchPanel('dashboard');
  });
})();
