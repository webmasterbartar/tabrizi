(function () {
  var T = window.TabriziAuth;
  if (!T || typeof T.fetchPrices !== 'function') return;

  function normalizeFa(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }

  /** عناوین کارت‌های ثابت صفحه → slug پیش‌فرض سید */
  var nameToSlug = {
    'طلای ۱۸ عیار': 'gold-18',
    'طلای ۲۴ نقدی': 'gold-24',
    'طلای آب‌شده': 'melted-gold',
    'تمام سکه امامی': 'coin-emami',
    'نیم سکه': 'coin-half',
    'ربع سکه': 'coin-quarter',
  };

  function toFaNumber(v) {
    var n = Number(String(v).replace(/[^\d.]/g, ''));
    if (!Number.isFinite(n)) return '—';
    return n.toLocaleString('fa-IR', { maximumFractionDigits: 0 });
  }

  function formatChangePercentLabel(raw) {
    if (raw == null || raw === '') return { up: null, html: '<span class="text-on-surface-variant">—</span>' };
    var n = Number(String(raw).replace(/,/g, '.').trim());
    if (!Number.isFinite(n)) return { up: null, html: '<span class="text-on-surface-variant">—</span>' };
    var up = n >= 0;
    var abs = Math.abs(n);
    var txt =
      (up ? '+' : '−') +
      abs.toLocaleString('fa-IR', { maximumFractionDigits: 2 }) +
      '٪';
    var cls = up
      ? 'text-tertiary bg-tertiary/10 border-tertiary/20'
      : 'text-error bg-error/10 border-error/20';
    var icon = up ? 'arrow_drop_up' : 'arrow_drop_down';
    return {
      up: up,
      html:
        '<span class="flex items-center text-[10px] ' +
        cls +
        ' px-1.5 py-0.5 rounded num-en font-bold border">' +
        '<span class="material-symbols-outlined text-[12px] leading-none" style="font-variation-settings: \'FILL\' 1;">' +
        icon +
        '</span>' +
        txt +
        '</span>',
    };
  }

  function updateChangePill(card, changePercent) {
    var row = card.querySelector('.flex.justify-between.items-end');
    if (!row) return;
    var pill = row.querySelector('span.flex.items-center');
    if (!pill) return;
    var info = formatChangePercentLabel(changePercent);
    pill.outerHTML = info.html;
  }

  function applyPriceToCard(card, inst) {
    var p = inst && inst.price;
    if (!p) return;
    card.setAttribute('data-buy-rial', String(T.parseRialNumber(p.buy)));
    card.setAttribute('data-sell-rial', String(T.parseRialNumber(p.sell)));
    var row = card.querySelector('.flex.justify-between.items-end');
    var nodes = row ? row.querySelectorAll('.text-label-md.num-en') : card.querySelectorAll('.text-label-md.num-en');
    if (!nodes.length) nodes = card.querySelectorAll('.num-en');
    var gold = T.isGoldGramInstrument(inst);
    if (nodes[0]) {
      nodes[0].innerHTML = gold
        ? T.formatGoldPriceCellHtml(p.buy, 'text-label-md num-en font-bold')
        : toFaNumber(p.buy);
    }
    if (nodes[1]) {
      nodes[1].innerHTML = gold
        ? T.formatGoldPriceCellHtml(p.sell, 'text-label-md num-en font-bold')
        : toFaNumber(p.sell);
    }
    updateChangePill(card, p.changePercent);
  }

  function instrumentGridFor(category) {
    var key =
      category === 'GOLD' ? 'gold' : category === 'COIN' ? 'coin' : category === 'BAR' ? 'bar' : 'other';
    var block = document.querySelector(
      'main > section.space-y-6 > div[data-product-category="' + key + '"]',
    );
    return block ? block.querySelector('.grid') : null;
  }

  function clearDynamicCards() {
    document.querySelectorAll('[data-tabrizi-api-dynamic="1"]').forEach(function (el) {
      el.remove();
    });
    var otherSec = document.getElementById('tabrizi-other-products');
    if (otherSec) otherSec.classList.add('hidden');
  }

  function buildDynamicCard(inst) {
    var unitHint = inst.unit === 'COUNT' ? 'قطعه' : '۱ گرم';
    var gramTag =
      inst.unit === 'COUNT'
        ? ''
        : ' <span class="font-normal opacity-80">/ گرم</span>';
    var ch = formatChangePercentLabel(inst.price && inst.price.changePercent).html;

    var div = document.createElement('div');
    div.className =
      'bg-[#1A1A1A] rounded-xl p-4 border border-outline-variant/15 flex flex-col gap-3';
    div.setAttribute('data-tabrizi-api-dynamic', '1');
    div.setAttribute('data-instrument-slug', inst.slug);

    div.innerHTML =
      '<div class="flex justify-between items-center">' +
      '<div>' +
      '<h3 class="text-title-sm font-bold text-on-surface"></h3>' +
      '<p class="text-label-sm text-on-surface-variant"></p>' +
      '</div>' +
      '<div class="mini-chart-wrap w-20 h-8 md:hidden" data-chart-index="0" data-compact="true">' +
      '<canvas class="mini-price-chart" aria-hidden="true"></canvas></div>' +
      '</div>' +
      '<div class="mini-chart-wrap hidden md:block h-24 w-full rounded-lg bg-surface-container/40 border border-outline-variant/10 overflow-hidden" data-chart-index="0">' +
      '<canvas class="mini-price-chart" aria-hidden="true"></canvas></div>' +
      '<div class="flex justify-between items-end">' +
      '<div class="flex gap-4">' +
      '<div><p class="text-[10px] text-on-surface-variant mb-0.5">خرید' +
      gramTag +
      '</p>' +
      '<p class="text-label-md num-en font-bold" style="color:var(--buy-local);">—</p></div>' +
      '<div><p class="text-[10px] text-on-surface-variant mb-0.5">فروش' +
      gramTag +
      '</p>' +
      '<p class="text-label-md num-en font-bold" style="color:var(--sell-local);">—</p></div>' +
      '</div>' +
      ch +
      '</div>' +
      '<div class="pt-2 border-t border-outline-variant/10 md:hidden">' +
      '<button type="button" class="w-fit px-2.5 py-1.5 text-[11px] font-semibold text-primary inline-flex items-center justify-center gap-1 hover:bg-primary/5 rounded-md transition-colors">' +
      '<span class="material-symbols-outlined text-[14px]">show_chart</span>مشاهده نمودار</button>' +
      '</div>';

    div.querySelector('h3').textContent = inst.nameFa || inst.slug;
    var sub = div.querySelector('h3 + p');
    if (sub) sub.textContent = unitHint;

    applyPriceToCard(div, inst);
    return div;
  }

  function resolveSlugForCard(card, prices, bySlug, usedSlugs) {
    var attr = card.getAttribute('data-instrument-slug');
    if (attr && bySlug[attr] && bySlug[attr].price && !usedSlugs[attr]) return attr;

    var h3 = card.querySelector('h3');
    if (!h3) return null;
    var title = normalizeFa(h3.textContent);

    var mapSlug = nameToSlug[title];
    if (mapSlug && bySlug[mapSlug] && bySlug[mapSlug].price && !usedSlugs[mapSlug]) return mapSlug;

    for (var i = 0; i < prices.length; i++) {
      var p = prices[i];
      if (!p || !p.slug || !p.price || usedSlugs[p.slug]) continue;
      if (normalizeFa(p.nameFa) === title) return p.slug;
    }
    return null;
  }

  async function syncPrices() {
    var prices = await T.fetchPrices();
    if (!Array.isArray(prices) || !prices.length) return;

    clearDynamicCards();

    var bySlug = {};
    prices.forEach(function (p) {
      if (p && p.slug) bySlug[p.slug] = p;
    });

    var usedSlugs = {};

    var staticCards = document.querySelectorAll(
      'main > section.space-y-6 > div[data-product-category] .grid > div',
    );
    staticCards.forEach(function (card) {
      if (!card.querySelector('.mini-chart-wrap')) return;
      if (card.getAttribute('data-tabrizi-api-dynamic') === '1') return;

      var slug = resolveSlugForCard(card, prices, bySlug, usedSlugs);
      if (!slug || !bySlug[slug] || !bySlug[slug].price) return;
      usedSlugs[slug] = true;
      card.setAttribute('data-instrument-slug', slug);
      applyPriceToCard(card, bySlug[slug]);
    });

    prices.forEach(function (p) {
      if (!p || !p.slug || !p.price || p.isActive === false) return;
      if (usedSlugs[p.slug]) return;

      usedSlugs[p.slug] = true;

      var key =
        p.category === 'GOLD' ? 'gold' : p.category === 'COIN' ? 'coin' : p.category === 'BAR' ? 'bar' : 'other';

      if (key === 'other') {
        var otherSec = document.getElementById('tabrizi-other-products');
        var otherGrid = document.getElementById('tabrizi-other-grid');
        if (!otherGrid) return;
        if (otherSec) otherSec.classList.remove('hidden');
        otherGrid.appendChild(buildDynamicCard(p));
        return;
      }

      var grid = instrumentGridFor(p.category);
      if (grid) grid.appendChild(buildDynamicCard(p));
    });

    afterDomSync();
  }

  function afterDomSync() {
    if (typeof window.initPriceCards === 'function') window.initPriceCards();
    if (typeof window.renderMiniPriceCharts === 'function') window.renderMiniPriceCharts();
    if (typeof window.filterProducts === 'function') window.filterProducts();
  }

  window.syncTabriziQeimatPrices = syncPrices;

  document.addEventListener('DOMContentLoaded', function () {
    syncPrices().catch(function () {});
  });
})();
