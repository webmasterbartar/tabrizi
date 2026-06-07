(function () {
  var T = window.TabriziAuth;
  if (!T) return;

  var TYPE_LABELS = {
    BUY_GOLD: 'خرید طلا',
    SELL_GOLD: 'فروش طلا',
    DEPOSIT: 'واریز وجه',
    WITHDRAW: 'برداشت وجه',
    CONVERT_RIAL_TO_GOLD: 'تبدیل ریال به طلا',
    CONVERT_GOLD_TO_RIAL: 'تبدیل طلا به ریال',
    TRANSFER_OUT: 'حواله خروجی',
    TRANSFER_IN: 'حواله ورودی',
    FEE: 'کارمزد',
    ADJUSTMENT: 'تعدیل',
  };

  function renderTransactions(list) {
    var box = document.getElementById('wallet-tx-list');
    if (!box) return;
    if (!list || !list.length) {
      box.innerHTML =
        '<p class="p-6 text-center text-sm" style="color:var(--text-muted);">تراکنشی ثبت نشده است.</p>';
      return;
    }
    box.innerHTML = list
      .map(function (tx) {
        var isGold = tx.amountGoldGrams && Number(tx.amountGoldGrams) !== 0;
        var positive =
          tx.type === 'DEPOSIT' ||
          tx.type === 'TRANSFER_IN' ||
          (tx.type === 'BUY_GOLD' &&
            tx.amountGoldGrams &&
            Number(tx.amountGoldGrams) !== 0);
        var amount = '';
        if (tx.type === 'CONVERT_RIAL_TO_GOLD' && tx.amountGoldGrams) {
          amount =
            '+' +
            T.formatGramFa(Math.abs(Number(tx.amountGoldGrams))) +
            ' · ' +
            T.formatMoneyFa(Math.abs(Number(tx.amountRial) || 0)) +
            ' ریال';
        } else if (isGold) {
          amount =
            (positive ? '+' : '-') +
            T.formatGramFa(Math.abs(Number(tx.amountGoldGrams)));
        } else {
          amount =
            (positive ? '+' : '-') +
            T.formatMoneyFa(Math.abs(Number(tx.amountRial))) +
            ' ریال';
        }
        var color = positive ? 'var(--buy-local)' : 'var(--sell-local)';
        if (tx.type === 'CONVERT_RIAL_TO_GOLD') color = 'var(--primary-local)';
        var status =
          tx.status === 'POSTED'
            ? 'تایید شده'
            : tx.status === 'PENDING'
              ? 'در حال بررسی'
              : tx.status === 'FAILED'
                ? 'ناموفق'
                : tx.status;
        return (
          '<div class="p-4 flex items-center justify-between gap-4">' +
          '<div class="flex items-center gap-3"><span class="w-10 h-10 rounded-full flex items-center justify-center" style="background:var(--surface-low); color:var(--primary-local);">' +
          '<span class="material-symbols-outlined">receipt</span></span>' +
          '<div><div class="font-bold text-sm">' +
          (TYPE_LABELS[tx.type] || tx.type) +
          '</div><div class="text-xs mt-1" style="color:var(--text-muted);">' +
          T.formatDateFa(tx.createdAt) +
          '</div></div></div>' +
          '<div class="text-left"><div class="font-black" style="color:' +
          color +
          ';" dir="ltr">' +
          amount +
          '</div><div class="text-[11px] mt-1" style="color:var(--text-muted);">' +
          status +
          '</div></div></div>'
        );
      })
      .join('');
  }

  async function loadWalletPage() {
    await T.refreshWallet();
    var txs = await T.fetchWalletTransactions(10);
    renderTransactions(txs);
  }

  function parseRialValue(raw) {
    return Math.round(
      Number(
        String(raw || '')
          .replace(/[۰-۹]/g, function (d) {
            return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d);
          })
          .replace(/[٠-٩]/g, function (d) {
            return '٠١٢٣٤٥٦٧٨٩'.indexOf(d);
          })
          .replace(/[^\d.]/g, ''),
      ) || 0,
    );
  }

  /** هم‌نامه با نرخ خرید طلای ۱۸ برای پیش‌نمایش «تبدیل» در مودال کیف */
  async function syncConvertPreviewGoldPrice() {
    if (typeof window.__kifUpdateGoldBuyPrice !== 'function') return null;
    try {
      var prices = await T.fetchPrices();
      var g = (prices || []).find(function (p) {
        return p.slug === 'gold-18';
      });
      if (g && g.price) {
        var buy = Number(String(g.price.buy || '').replace(/[^\d.]/g, ''));
        var sell = Number(String(g.price.sell || '').replace(/[^\d.]/g, ''));
        if (buy > 0 && typeof window.__kifUpdateGoldBuyPrice === 'function') {
          window.__kifUpdateGoldBuyPrice(buy);
        }
        if (sell > 0 && typeof window.__kifUpdateGoldSellPrice === 'function') {
          window.__kifUpdateGoldSellPrice(sell);
        }
        if (buy > 0) return buy;
      }
    } catch (e) {
      console.warn('kif gold price', e);
    }
    return null;
  }

  async function syncWalletRialForPreview() {
    try {
      var w = await T.fetchWallet();
      var rial = parseRialValue(w && w.balanceRial);
      window.__kifWalletRial = rial;
      if (typeof window.__kifRefreshWalletPreview === 'function') {
        window.__kifRefreshWalletPreview();
      }
      return rial;
    } catch (e) {
      window.__kifWalletRial = null;
      return null;
    }
  }

  window.kifPrepareConvertModal = async function () {
    await syncConvertPreviewGoldPrice();
    await syncWalletRialForPreview();
  };

  function parseWalletAmountInput() {
    var input = document.getElementById('wallet-amount');
    if (!input) return 0;
    var raw = String(input.value || '')
      .replace(/[۰-۹]/g, function (d) {
        return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d);
      })
      .replace(/[٠-٩]/g, function (d) {
        return '٠١٢٣٤٥٦٧٨٩'.indexOf(d);
      });
    return Math.round(Number(raw.replace(/[^\d]/g, '')) || 0);
  }

  window.submitWalletAction = async function () {
    var note = document.getElementById('wallet-summary-note');
    var submit = document.getElementById('wallet-submit-btn');
    var typeEl = document.getElementById('wallet-action-type');
    var mode = typeEl ? typeEl.value : 'deposit';

    var convertOptBtn = document.querySelector('[data-wallet-option].active');
    var convertOpt = convertOptBtn ? convertOptBtn.getAttribute('data-wallet-option') || '' : '';
    var amount = parseWalletAmountInput();

    if (mode === 'convert' && convertOpt.indexOf('طلا به ریال') >= 0) {
      var goldInputEarly = document.getElementById('wallet-gold-amount');
      var goldEarly = goldInputEarly
        ? Number(
            String(goldInputEarly.value)
              .replace(/[۰-۹]/g, function (d) {
                return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d);
              })
              .replace(/[^\d.]/g, ''),
          ) || 0
        : 0;
      if (!(goldEarly > 0)) {
        if (note) note.textContent = 'مقدار طلا را وارد کنید.';
        return;
      }
    } else if (!amount) {
      if (note) note.textContent = 'مبلغ را وارد کنید.';
      return;
    }

    if (mode === 'convert') {
      if (convertOpt.indexOf('ریال به طلا') >= 0) {
        var walletRial =
          window.__kifWalletRial != null
            ? window.__kifWalletRial
            : await syncWalletRialForPreview();
        if (walletRial != null && walletRial < amount) {
          if (note) {
            note.textContent =
              'موجودی ریالی (' +
              T.formatMoneyFa(walletRial) +
              ' ریال) برای این تبدیل کافی نیست. ابتدا «واریز وجه» انجام دهید.';
          }
          return;
        }
        var minGoldRial = await syncConvertPreviewGoldPrice();
        if (minGoldRial && amount < minGoldRial) {
          if (note) {
            note.textContent =
              'حداقل مبلغ تبدیل باید معادل یک گرم طلا باشد (نرخ فعلی: ' +
              T.formatMoneyFa(minGoldRial) +
              ' ریال به ازای هر گرم).';
          }
          return;
        }
      } else {
        await syncConvertPreviewGoldPrice();
      }
    }

    if (submit) {
      submit.disabled = true;
      submit.textContent = 'در حال ثبت...';
    }
    try {
      if (mode === 'deposit') {
        var receiptInput = document.getElementById('wallet-deposit-receipt');
        var file = receiptInput && receiptInput.files && receiptInput.files[0];
        if (!file) {
          if (note) note.textContent = 'لطفاً فیش واریز را انتخاب کنید.';
          return;
        }
        var uploaded = await T.uploadDepositReceipt(file);
        var dep = await T.createDeposit({
          amountRial: String(amount),
          method: 'CARD_TO_CARD',
          receiptFileId: uploaded && uploaded.id,
          platformReceivingAccountId: window.__kifDepositAccountId || undefined,
        });
        if (note) {
          note.textContent =
            'درخواست واریز ثبت شد. کد پیگیری: ' +
            (dep && dep.trackingCode ? dep.trackingCode : '—') +
            ' — پس از تأیید مدیر موجودی شارژ می‌شود.';
        }
      } else if (mode === 'withdraw') {
        var bankSel = document.getElementById('wallet-bank-account');
        var bankId = bankSel && bankSel.value;
        if (!bankId) {
          if (note) note.textContent = 'حساب بانکی مقصد را انتخاب کنید.';
          return;
        }
        var wd = await T.createWithdrawal({
          amountRial: String(amount),
          bankAccountId: bankId,
        });
        if (note) {
          note.textContent =
            'درخواست برداشت ثبت شد (' +
            (wd && wd.trackingCode ? wd.trackingCode : '') +
            '). پس از تأیید مدیر پرداخت می‌شود.';
        }
      } else if (mode === 'convert') {
        var result;
        if (convertOpt.indexOf('ریال به طلا') >= 0) {
          result = await T.walletConvert({
            direction: 'RIAL_TO_GOLD',
            amountRial: String(amount),
          });
          var grams =
            result && result.conversion && result.conversion.goldGrams
              ? result.conversion.goldGrams
              : null;
          if (note) {
            note.textContent = grams
              ? 'تبدیل انجام شد: ' +
                T.formatMoneyFa(amount) +
                ' ریال → ' +
                T.formatGramFa(grams)
              : 'تبدیل انجام شد.';
          }
        } else {
          var goldInput = document.getElementById('wallet-gold-amount');
          var goldAmt = goldInput
            ? Number(
                String(goldInput.value)
                  .replace(/[۰-۹]/g, function (d) {
                    return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d);
                  })
                  .replace(/[^\d.]/g, ''),
              ) || 0
            : 0;
          result = await T.walletConvert({
            direction: 'GOLD_TO_RIAL',
            amountGoldGrams: String(goldAmt),
          });
          if (note) note.textContent = result.message || 'درخواست تبدیل ثبت شد.';
        }
      } else {
        if (note) note.textContent = 'این عملیات پشتیبانی نمی‌شود.';
        return;
      }
      await loadWalletPage();
      window.setTimeout(function () {
        if (typeof window.closeWalletAction === 'function') window.closeWalletAction();
      }, 700);
    } catch (e) {
      if (note) note.textContent = e.message || 'خطا در ثبت';
    } finally {
      if (submit) {
        submit.disabled = false;
        if (mode === 'deposit') submit.textContent = 'ثبت واریز';
        else if (mode === 'withdraw') submit.textContent = 'ثبت برداشت';
        else if (mode === 'convert') submit.textContent = 'ثبت تبدیل';
        else submit.textContent = 'ثبت درخواست';
      }
    }
  };

  document.addEventListener('DOMContentLoaded', async function () {
    var user = await T.requireAuth('vorod.html');
    if (!user) return;
    T.applyUserToPage(user);
    await loadWalletPage();
    await syncConvertPreviewGoldPrice();
    await syncWalletRialForPreview();
  });
})();
