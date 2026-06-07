(function () {
  var T = window.TabriziAuth;
  if (!T) return;

  function toEn(v) {
    return String(v || '')
      .replace(/[۰-۹]/g, function (d) {
        return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d);
      })
      .replace(/[٠-٩]/g, function (d) {
        return '٠١٢٣٤٥٦٧٨٩'.indexOf(d);
      });
  }

  function toFa(v) {
    return String(v || '').replace(/\d/g, function (d) {
      return '۰۱۲۳۴۵۶۷۸۹'[Number(d)];
    });
  }

  function num(id) {
    return Number(toEn(document.getElementById(id).value).replace(/[^\d.]/g, '')) || 0;
  }

  function fmt(v) {
    return toFa((Math.round(v * 1000) / 1000).toLocaleString('en-US', { maximumFractionDigits: 3 }));
  }

  window.updateTransferSummary = function () {
    var g = num('transfer-grams');
    var f = num('transfer-fee');
    var sg = document.getElementById('summary-grams');
    var sf = document.getElementById('summary-fee');
    var st = document.getElementById('summary-total');
    if (sg) sg.textContent = fmt(g) + ' گرم';
    if (sf) sf.textContent = fmt(f) + ' گرم';
    if (st) st.textContent = fmt(g + f) + ' گرم';
  };

  async function loadSellable() {
    try {
      var w = await T.fetchWallet();
      var el = document.querySelector('#transfer-sellable, .soft b');
      var sellable = w && w.sellableGoldGrams ? T.formatGramFa(w.sellableGoldGrams) : '—';
      var box = document.querySelector('aside .soft b');
      if (box) box.textContent = sellable.replace(/\s*گرم.*/, '') + ' گرم';
    } catch (e) {}
  }

  window.submitTransfer = async function () {
    window.updateTransferSummary();
    var grams = num('transfer-grams');
    var fee = num('transfer-fee');
    if (!(grams > 0)) {
      window.alert('مقدار حواله را وارد کنید.');
      return;
    }
    try {
      var product = document.getElementById('transfer-product');
      var productName = product ? product.value : 'طلای ۱۸ عیار';
      var result = await T.createTransfer({
        recipientPhone: toEn(document.getElementById('recipient-phone').value),
        recipientNationalCode: toEn(document.getElementById('recipient-national').value),
        recipientFullName: document.getElementById('recipient-name').value.trim(),
        amountGrams: String(grams),
        feeGrams: String(fee || 0),
        note: document.getElementById('transfer-note').value.trim(),
        productNameFa: productName,
      });
      var toast = document.getElementById('transfer-toast');
      if (toast) {
        toast.textContent =
          'حواله ثبت شد. کد پیگیری: ' + (result.trackingCode || '—') + ' — در انتظار تأیید مدیر';
        toast.classList.add('show');
        setTimeout(function () {
          toast.classList.remove('show');
        }, 4000);
      }
      await loadSellable();
    } catch (e) {
      window.alert(e.message || 'خطا در ثبت حواله');
    }
  };

  document.addEventListener('DOMContentLoaded', async function () {
    var user = await T.requireAuth('vorod.html');
    if (!user) return;
    T.applyUserToPage(user);
    await loadSellable();
    ['transfer-grams', 'transfer-fee'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('input', window.updateTransferSummary);
    });
    window.updateTransferSummary();
  });
})();
