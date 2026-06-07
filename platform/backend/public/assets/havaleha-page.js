(function () {
  var T = window.TabriziAuth;
  if (!T) return;

  var activeFilter = 'all';
  var transfers = [];
  var filtered = [];

  function uiStatus(apiStatus) {
    if (apiStatus === 'COMPLETED') return 'done';
    if (apiStatus === 'CANCELLED' || apiStatus === 'FAILED') return 'cancelled';
    return 'pending';
  }

  function statusLabel(ui) {
    if (ui === 'done') return { text: 'تکمیل شده', icon: 'check_circle', color: 'var(--buy)' };
    if (ui === 'cancelled') return { text: 'لغو شده', icon: 'cancel', color: 'var(--sell)' };
    return { text: 'در بررسی', icon: 'hourglass_top', color: 'var(--pending)' };
  }

  function iconBox(ui) {
    if (ui === 'done') return 'background:rgba(26,120,67,.12);color:var(--buy);';
    if (ui === 'cancelled') return 'background:rgba(170,30,30,.12);color:var(--sell);';
    return 'background:rgba(201,168,76,.14);color:var(--primary);';
  }

  function buildCard(t) {
    var ui = uiStatus(t.status);
    var st = statusLabel(ui);
    var code = t.trackingCode || '—';
    var name = t.recipientFullName || '—';
    var grams = T.formatGramFa(t.amountGrams);
    var dateFa = T.formatDateFa(t.createdAt);
    var desc =
      t.note ||
      (ui === 'done'
        ? 'حواله تکمیل شد'
        : ui === 'cancelled'
          ? 'حواله لغو شد'
          : 'در انتظار تأیید مدیر');
    var phone = t.recipientPhone ? T.formatPhoneFa(t.recipientPhone) : '';

    return (
      '<article class="transfer card rounded-[22px] p-4 cursor-pointer" data-status="' +
      ui +
      '" data-code="' +
      code +
      '" data-name="' +
      name +
      '" data-phone="' +
      phone +
      '" data-grams="' +
      grams +
      '" data-date="' +
      dateFa +
      '" data-desc="' +
      desc +
      '">' +
      '<div class="flex items-start gap-3">' +
      '<span class="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style="' +
      iconBox(ui) +
      '"><span class="material-symbols-outlined icon-fill">' +
      st.icon +
      '</span></span>' +
      '<div class="flex-1 min-w-0">' +
      '<div class="flex justify-between gap-3"><b>' +
      code +
      '</b><span class="text-xs font-black" style="color:' +
      st.color +
      ';">' +
      st.text +
      '</span></div>' +
      '<p class="text-sm mt-1" style="color:var(--text-muted);">' +
      name +
      ' · ' +
      grams +
      ' · ' +
      dateFa +
      '</p></div></div></article>'
    );
  }

  function updateStats(rows) {
    var total = rows.length;
    var pending = 0;
    var done = 0;
    var cancelled = 0;
    rows.forEach(function (t) {
      var ui = uiStatus(t.status);
      if (ui === 'pending') pending++;
      else if (ui === 'done') done++;
      else cancelled++;
    });
    var map = {
      'transfer-stat-total': T.formatNumberFa(total, 0),
      'transfer-stat-pending': T.formatNumberFa(pending, 0),
      'transfer-stat-done': T.formatNumberFa(done, 0),
      'transfer-stat-cancelled': T.formatNumberFa(cancelled, 0),
    };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = map[id];
    });
  }

  function norm(v) {
    return String(v || '')
      .replace(/[ي]/g, 'ی')
      .replace(/[ك]/g, 'ک')
      .toLowerCase();
  }

  function applyFilter() {
    var search = document.getElementById('transfer-search');
    var q = search ? norm(search.value) : '';
    filtered = transfers.filter(function (t) {
      var ui = uiStatus(t.status);
      if (activeFilter !== 'all' && ui !== activeFilter) return false;
      if (!q) return true;
      var hay = norm(
        (t.trackingCode || '') +
          ' ' +
          (t.recipientFullName || '') +
          ' ' +
          (t.recipientPhone || '') +
          ' ' +
          (t.note || ''),
      );
      return hay.indexOf(q) > -1;
    });

    var list = document.getElementById('transfer-list');
    var empty = document.getElementById('empty');
    if (!list) return;

    if (!filtered.length) {
      list.innerHTML = '';
      if (empty) empty.classList.remove('hidden');
      return;
    }
    if (empty) empty.classList.add('hidden');
    list.innerHTML = filtered.map(buildCard).join('');

    list.querySelectorAll('.transfer').forEach(function (card) {
      card.addEventListener('click', function () {
        openDetail(card);
      });
    });
  }

  function openDetail(card) {
    var modal = document.getElementById('detail-modal');
    if (!modal) return;
    document.getElementById('detail-code').textContent = card.dataset.code || '—';
    document.getElementById('detail-date').textContent = card.dataset.date || '';
    document.getElementById('detail-name').textContent = card.dataset.name || '';
    document.getElementById('detail-phone').textContent = card.dataset.phone || '';
    document.getElementById('detail-grams').textContent = card.dataset.grams || '';
    var ui = card.dataset.status;
    document.getElementById('detail-status').textContent =
      ui === 'done' ? 'تکمیل شده' : ui === 'pending' ? 'در بررسی' : 'لغو شده';
    document.getElementById('detail-desc').textContent = card.dataset.desc || '';
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  window.closeDetail = function () {
    var modal = document.getElementById('detail-modal');
    if (modal) modal.classList.remove('open');
    document.body.style.overflow = '';
  };

  async function loadTransfers() {
    var list = document.getElementById('transfer-list');
    if (list) {
      list.innerHTML =
        '<div class="card rounded-[22px] p-6 text-center text-sm" style="color:var(--text-muted);">در حال بارگذاری…</div>';
    }
    try {
      var rows = await T.fetchTransfers(80);
      transfers = Array.isArray(rows) ? rows : [];
      updateStats(transfers);
      applyFilter();
    } catch (e) {
      transfers = [];
      updateStats([]);
      if (list) {
        list.innerHTML =
          '<div class="card rounded-[22px] p-6 text-center text-sm" style="color:var(--sell);">' +
          (e.message || 'خطا در دریافت حواله‌ها') +
          '</div>';
      }
    }
  }

  document.addEventListener('DOMContentLoaded', async function () {
    var user = await T.requireAuth('vorod.html?next=havaleha.html');
    if (!user) return;
    T.applyUserToPage(user);

    document.querySelectorAll('.filter').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeFilter = btn.dataset.status || 'all';
        document.querySelectorAll('.filter').forEach(function (x) {
          x.classList.toggle('active', x === btn);
        });
        applyFilter();
      });
    });

    var search = document.getElementById('transfer-search');
    if (search) search.addEventListener('input', applyFilter);

    await loadTransfers();
  });
})();
