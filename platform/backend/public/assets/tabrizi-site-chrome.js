/**
 * هدر و منوی موبایل یکسان — منبع: partials/site-chrome.html (مثل asli.html)
 */
(function (global) {
  var PAGE_BY_PATH = {
    '': 'home',
    'asli.html': 'home',
    'index.html': 'home',
    'qeimat.html': 'prices',
    'kif.html': 'wallet',
    'dr.html': 'orders',
    'hesab.html': 'account',
    'elanat.html': 'announcements',
    'havale.html': 'transfers',
    'havaleha.html': 'transfers',
  };

  var mobileMenuOpen = false;

  function detectPageId() {
    var bodyPage = document.body && document.body.getAttribute('data-tabrizi-page');
    if (bodyPage) return bodyPage;
    var path = (global.location.pathname || '').split('/').pop() || 'asli.html';
    return PAGE_BY_PATH[path] || null;
  }

  function updateThemeUI() {
    var dark = document.documentElement.classList.contains('dark');
    var icon = document.getElementById('theme-icon');
    if (icon) icon.textContent = dark ? 'light_mode' : 'dark_mode';
  }

  function toggleTheme() {
    var isDark = document.documentElement.classList.toggle('dark');
    try {
      localStorage.setItem('theme', isDark ? 'dark' : 'light');
    } catch (e) {}
    updateThemeUI();
  }

  function toggleMobileMenu(forceClose) {
    var menu = document.getElementById('mobile-menu');
    var icon = document.getElementById('mobile-menu-icon');
    if (!menu) return;
    mobileMenuOpen = forceClose === true ? false : !mobileMenuOpen;
    if (mobileMenuOpen) {
      menu.classList.add('open');
      menu.setAttribute('aria-hidden', 'false');
      if (icon) icon.textContent = 'close';
      document.body.style.overflow = 'hidden';
    } else {
      menu.classList.remove('open');
      menu.setAttribute('aria-hidden', 'true');
      if (icon) icon.textContent = 'menu';
      document.body.style.overflow = '';
    }
  }

  function applyActiveNav(pageId) {
    document.querySelectorAll('[data-tabrizi-nav]').forEach(function (el) {
      var on = pageId && el.getAttribute('data-tabrizi-nav') === pageId;
      el.classList.toggle('active', on);
      if (on) {
        el.classList.add('font-semibold');
      } else {
        el.classList.remove('font-semibold');
      }
    });
    document.querySelectorAll('[data-tabrizi-mobile-nav]').forEach(function (el) {
      var on = pageId && el.getAttribute('data-tabrizi-mobile-nav') === pageId;
      el.classList.toggle('tabrizi-mobile-active', on);
    });
  }

  function parseNum(v) {
    var T = global.TabriziAuth;
    if (T && T.parseRialNumber) return T.parseRialNumber(v);
    return Number(String(v || '').replace(/[^\d.]/g, '')) || 0;
  }

  async function syncHeaderLivePrice() {
    var T = global.TabriziAuth;
    if (!T || typeof T.fetchPrices !== 'function') return;
    var priceEl = document.getElementById('live-price');
    if (!priceEl) return;
    try {
      var prices = await T.fetchPrices();
      if (!Array.isArray(prices)) return;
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
      priceEl.textContent = T.formatNumberFa(pick.price.buy, 0);
      var liveMes = document.getElementById('live-price-mesghal');
      if (liveMes && T.isGoldGramInstrument && T.isGoldGramInstrument(pick)) {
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
      var arrowEl = document.getElementById('live-arrow');
      var dotEl = document.getElementById('live-dot');
      if (arrowEl) {
        arrowEl.textContent = up ? 'arrow_drop_up' : 'arrow_drop_down';
        arrowEl.style.color = color;
      }
      if (dotEl) dotEl.style.background = color;
    } catch (e) {
      console.warn('header live price', e);
    }
  }

  async function syncUserChrome() {
    var T = global.TabriziAuth;
    if (!T) return;
    try {
      if (T.syncAdminLinksVisibility) T.syncAdminLinksVisibility();
      if (T.applyUserToPage) T.applyUserToPage(await T.fetchMe().catch(function () { return T.getStoredUser(); }));
      else if (T.getStoredUser) {
        var u = T.getStoredUser();
        var name = (u && (u.fullName || u.phone)) || 'کاربر';
        var menuName = document.getElementById('menu-user-name');
        var headerName = document.getElementById('header-user-name');
        if (menuName) menuName.textContent = name;
        if (headerName) headerName.textContent = name;
      }
      if (T.refreshWallet) await T.refreshWallet();
    } catch (e) {
      /* مهمان یا سرور خاموش */
    }
  }

  function removeLegacyChrome() {
    var header = document.getElementById('app-header');
    var menu = document.getElementById('mobile-menu');
    if (header && header.parentElement && header.parentElement.id !== 'tabrizi-chrome-mount') {
      header.remove();
    }
    if (menu && menu.parentElement && menu.parentElement.id !== 'tabrizi-chrome-mount') {
      menu.remove();
    }
  }

  async function injectChrome() {
    var mount = document.getElementById('tabrizi-chrome-mount');
    if (!mount) return false;
    removeLegacyChrome();
    try {
      var res = await fetch('./partials/site-chrome.html', { cache: 'no-cache' });
      if (!res.ok) throw new Error('chrome fetch');
      mount.innerHTML = await res.text();
      return true;
    } catch (e) {
      console.warn('tabrizi chrome', e);
      return false;
    }
  }

  async function initSiteChrome() {
    var mount = document.getElementById('tabrizi-chrome-mount');
    if (mount && !document.getElementById('app-header')) {
      await injectChrome();
    }
    applyActiveNav(detectPageId());
    updateThemeUI();
    await syncHeaderLivePrice();
    await syncUserChrome();
  }

  global.toggleTheme = toggleTheme;
  global.toggleMobileMenu = toggleMobileMenu;
  global.TabriziSiteChrome = {
    init: initSiteChrome,
    applyActiveNav: applyActiveNav,
    syncHeaderLivePrice: syncHeaderLivePrice,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSiteChrome);
  } else {
    initSiteChrome();
  }
})(typeof window !== 'undefined' ? window : global);
