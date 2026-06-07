(function () {
  var T = window.TabriziAuth;
  if (!T) return;

  /** تطبیق عنوان‌های ثابت HTML با slug سرور */
  var nameToSlug = {
    'طلای ۲۴ نقدی': 'gold-24',
    'طلای ۱۸ نقدی': 'gold-18',
    'طلای ۱۸ عیار': 'gold-18',
    'طلای آب‌شده': 'melted-gold',
    'تمام سکه': 'coin-emami',
    'تمام سکه امامی': 'coin-emami',
    'نیم سکه': 'coin-half',
    'ربع سکه': 'coin-quarter',
  };

  function normalizeFa(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }

  function unitLabel(unit) {
    return unit === 'COUNT' ? '۱ عدد' : '۱ گرم';
  }

  function parseNum(v) {
    return Number(String(v || '').replace(/[^\d.]/g, '')) || 0;
  }

  /** سری نمودار مودال — بر اساس قیمت خرید */
  function buildSeriesFromBuy(buyNum) {
    var out = [];
    for (var i = 0; i < 10; i++) {
      var wave = Math.sin(i * 0.85) * buyNum * 0.004;
      out.push(Math.round(buyNum * (0.992 + (i / 9) * 0.016) + wave));
    }
    return out.join(',');
  }

  function chartMetaFromBuy(buyNum) {
    var high = Math.round(buyNum * 1.012);
    var low = Math.round(buyNum * 0.988);
    var avg = Math.round((high + low) / 2);
    var change = ((buyNum - avg) / avg) * 100;
    var sign = change >= 0 ? '+' : '−';
    return {
      high: high,
      low: low,
      avg: avg,
      change:
        sign +
        Math.abs(change).toLocaleString('fa-IR', { maximumFractionDigits: 1 }) +
        '٪',
      series: buildSeriesFromBuy(buyNum),
    };
  }

  function formatDatasetPrice(rial) {
    return T.formatNumberFa(rial, 0);
  }

  function applyPriceToRow(row, inst) {
    if (!inst || !inst.price) return;
    var buyNum = parseNum(inst.price.buy);
    var sellNum = parseNum(inst.price.sell);
    if (!(buyNum > 0)) return;

    var meta = chartMetaFromBuy(buyNum);
    var unit = unitLabel(inst.unit);
    var buyFa = formatDatasetPrice(inst.price.buy);
    var sellFa = formatDatasetPrice(inst.price.sell);
    var now = new Date();
    var timeFa = now.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });

    row.setAttribute('data-instrument-slug', inst.slug);
    row.dataset.product = inst.nameFa;
    row.dataset.unit = unit;
    row.dataset.buy = buyFa;
    row.dataset.sell = sellFa;
    row.dataset.buyRial = String(buyNum);
    row.dataset.sellRial = String(sellNum);
    row.dataset.high = formatDatasetPrice(meta.high);
    row.dataset.avg = formatDatasetPrice(meta.avg);
    row.dataset.low = formatDatasetPrice(meta.low);
    row.dataset.change = meta.change;
    row.dataset.time = timeFa;
    row.dataset.series = meta.series;

    var cols = row.querySelectorAll(':scope > div');
    if (cols.length >= 3) {
      cols[0].textContent = inst.nameFa;
      if (T.isGoldGramInstrument(inst)) {
        cols[1].innerHTML = T.formatGoldPriceCellHtml(inst.price.buy, 'text-sm font-label text-center font-semibold');
        cols[2].innerHTML = T.formatGoldPriceCellHtml(
          inst.price.sell,
          'text-sm font-label text-left font-semibold',
        );
      } else {
        cols[1].textContent = buyFa;
        cols[2].textContent = sellFa;
      }
    }
  }

  function buildPriceRow(inst, index) {
    var buyNum = parseNum(inst.price.buy);
    var sellNum = parseNum(inst.price.sell);
    var meta = chartMetaFromBuy(buyNum);
    var unit = unitLabel(inst.unit);
    var buyFa = formatDatasetPrice(inst.price.buy);
    var sellFa = formatDatasetPrice(inst.price.sell);
    var now = new Date();
    var timeFa = now.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
    var bg = index % 2 === 0 ? 'var(--surface)' : 'var(--surface-low)';
    var borderCls = index < 999 ? ' border-b' : '';

    var row = document.createElement('div');
    row.setAttribute('data-tabrizi-home-dynamic', '1');
    row.setAttribute('data-instrument-slug', inst.slug);
    row.className =
      'price-row grid grid-cols-3 px-5 py-3.5 items-center select-none' + borderCls;
    row.style.backgroundColor = bg;
    row.style.borderColor = 'var(--border)';

    row.dataset.product = inst.nameFa;
    row.dataset.unit = unit;
    row.dataset.buy = buyFa;
    row.dataset.sell = sellFa;
    row.dataset.buyRial = String(buyNum);
    row.dataset.sellRial = String(sellNum);
    row.dataset.high = formatDatasetPrice(meta.high);
    row.dataset.avg = formatDatasetPrice(meta.avg);
    row.dataset.low = formatDatasetPrice(meta.low);
    row.dataset.change = meta.change;
    row.dataset.time = timeFa;
    row.dataset.series = meta.series;

    row.innerHTML =
      '<div class="text-sm font-medium text-right" style="color:var(--text);"></div>' +
      '<div class="price-cell-buy text-sm font-label text-center font-semibold" style="color:var(--buy);" role="button" tabindex="0"></div>' +
      '<div class="price-cell-sell text-sm font-label text-left font-semibold" style="color:var(--sell);" role="button" tabindex="0"></div>';

    applyPriceToRow(row, inst);
    return row;
  }

  function resolveSlugForRow(row, bySlug, usedSlugs, prices) {
    var attr = row.getAttribute('data-instrument-slug');
    if (attr && bySlug[attr] && bySlug[attr].price && !usedSlugs[attr]) return attr;

    var titleEl = row.querySelector(':scope > div');
    if (!titleEl) return null;
    var title = normalizeFa(titleEl.textContent);

    var mapSlug = nameToSlug[title];
    if (mapSlug && bySlug[mapSlug] && bySlug[mapSlug].price && !usedSlugs[mapSlug]) return mapSlug;

    for (var i = 0; i < prices.length; i++) {
      var p = prices[i];
      if (!p || !p.slug || !p.price || usedSlugs[p.slug]) continue;
      if (normalizeFa(p.nameFa) === title) return p.slug;
    }
    return null;
  }

  function updateLiveGoldHeader(prices) {
    if (window._tabriziPriceSimInterval) {
      clearInterval(window._tabriziPriceSimInterval);
      window._tabriziPriceSimInterval = null;
    }

    var pick =
      prices.find(function (p) {
        return p.slug === 'gold-24' && p.price;
      }) ||
      prices.find(function (p) {
        return p.slug === 'gold-18' && p.price;
      }) ||
      prices.find(function (p) {
        return p.category === 'GOLD' && p.price;
      });

    if (!pick || !pick.price) return;

    var buyNum = parseNum(pick.price.buy);
    var priceEl = document.getElementById('live-price');
    var arrowEl = document.getElementById('live-arrow');
    var dotEl = document.getElementById('live-dot');
    if (!priceEl) return;

    priceEl.textContent = T.formatNumberFa(pick.price.buy, 0);
    var liveMes = document.getElementById('live-price-mesghal');
    if (liveMes && T.isGoldGramInstrument(pick)) {
      liveMes.classList.remove('hidden');
      liveMes.textContent =
        T.formatMoneyFa(T.rialPerGramToMesghal(pick.price.buy)) + ' / مثقال';
    } else if (liveMes) {
      liveMes.classList.add('hidden');
    }
    var change = pick.price.changePercent != null ? parseNum(pick.price.changePercent) : 0;
    var up = change >= 0;
    var color = up ? '#2DC870' : '#E04040';
    priceEl.style.color = color;
    if (arrowEl) {
      arrowEl.textContent = up ? 'arrow_drop_up' : 'arrow_drop_down';
      arrowEl.style.color = color;
    }
    if (dotEl) dotEl.style.background = color;
  }

  function setPricesUpdatedLabel() {
    var el = document.getElementById('home-prices-updated');
    if (!el) return;
    var now = new Date();
    el.textContent =
      'به‌روزرسانی: ' +
      now.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  }

  async function syncHomePrices() {
    if (typeof T.fetchPrices !== 'function') return;
    var listRoot = document.getElementById('home-prices-list');
    if (!listRoot) return;

    try {
      var prices = await T.fetchPrices();
      if (!Array.isArray(prices)) return;

      listRoot.querySelectorAll('[data-tabrizi-home-dynamic]').forEach(function (n) {
        n.remove();
      });

      var active = prices.filter(function (p) {
        return p && p.slug && p.price && p.isActive !== false;
      });
      if (!active.length) return;

      var bySlug = {};
      active.forEach(function (p) {
        bySlug[p.slug] = p;
      });

      var usedSlugs = {};
      var staticRows = listRoot.querySelectorAll('.price-row:not([data-tabrizi-home-dynamic])');
      staticRows.forEach(function (row) {
        var slug = resolveSlugForRow(row, bySlug, usedSlugs, active);
        if (!slug) return;
        usedSlugs[slug] = true;
        applyPriceToRow(row, bySlug[slug]);
      });

      var dynamicIndex = 0;
      active.forEach(function (p) {
        if (usedSlugs[p.slug]) return;
        usedSlugs[p.slug] = true;
        listRoot.appendChild(buildPriceRow(p, staticRows.length + dynamicIndex));
        dynamicIndex += 1;
      });

      if (!listRoot.querySelector('.price-row')) {
        active.forEach(function (p, i) {
          listRoot.appendChild(buildPriceRow(p, i));
        });
      }

      setPricesUpdatedLabel();
      updateLiveGoldHeader(active);

      if (typeof window.refreshTradableProductsFromServer === 'function') {
        window.refreshTradableProductsFromServer();
      }
    } catch (e) {
      console.warn('tabrizi home prices', e);
    }
  }

  function updateOrderStats(orders) {
    var pending = 0;
    var approved = 0;
    var cancelled = 0;
    (orders || []).forEach(function (o) {
      if (o.uiStatus === 'pending') pending += 1;
      else if (o.uiStatus === 'approved') approved += 1;
      else if (o.uiStatus === 'cancelled') cancelled += 1;
    });
    document.querySelectorAll('[data-dash-stat]').forEach(function (el) {
      var key = el.getAttribute('data-dash-stat');
      if (key === 'pending') el.textContent = String(pending);
      if (key === 'approved') el.textContent = String(approved);
      if (key === 'cancelled') el.textContent = String(cancelled);
    });
  }

  async function loadDashboard() {
    await T.refreshWallet();
    var orders = await T.fetchOrders();
    updateOrderStats(orders);
    await syncHomePrices();
    try {
      var anns = await T.fetchAnnouncementsActive();
      if (Array.isArray(anns) && anns.length) {
        var text = anns[0].title ? anns[0].title + ' — ' + anns[0].body : anns[0].body;
        var p = document.querySelector('.announcement-blink');
        if (p) p.textContent = text;
      }
    } catch (e) {
      console.warn(e);
    }
  }

  document.addEventListener('DOMContentLoaded', async function () {
    var user = await T.requireAuth('vorod.html');
    if (!user) return;
    T.applyUserToPage(user);
    try {
      await loadDashboard();
    } catch (e) {
      console.error(e);
    }
  });

  document.addEventListener('tabrizi:wallet-updated', function () {
    /* sidebar و کارت اصلی از refreshWallet به‌روز می‌شوند */
  });

  window.tabriziReloadDashboard = loadDashboard;
  window.syncTabriziHomePrices = syncHomePrices;
})();
