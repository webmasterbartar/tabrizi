(function () {
  var API = '/api/v1';

  function el(id) {
    return document.getElementById(id);
  }

  function setDot(id, ok) {
    var d = el(id);
    if (!d) return;
    d.className = 'dot ' + (ok ? 'ok' : 'fail');
  }

  function setText(id, text) {
    var n = el(id);
    if (n) n.textContent = text;
  }

  async function checkApi() {
    try {
      var res = await fetch(API + '/health');
      var data = await res.json();
      var ok = res.ok && data.status === 'ok';
      setDot('dot-api', ok);
      setText(
        'txt-api',
        ok ? 'در دسترس — ' + (data.service || 'api') : 'خطا',
      );
      return ok;
    } catch (e) {
      setDot('dot-api', false);
      setText('txt-api', 'سرور خاموش یا غیرقابل دسترس');
      return false;
    }
  }

  async function checkDb() {
    try {
      var res = await fetch(API + '/health/db');
      var data = await res.json();
      var ok = res.ok && data.database === 'connected';
      setDot('dot-db', ok);
      setText('txt-db', ok ? 'PostgreSQL متصل است' : 'خطای اتصال');
      return ok;
    } catch (e) {
      setDot('dot-db', false);
      setText('txt-db', 'در دسترس نیست');
      return false;
    }
  }

  async function refreshAll() {
    el('btn-refresh').disabled = true;
    el('btn-refresh').textContent = 'در حال بررسی…';
    await checkApi();
    await checkDb();
    setText('last-check', new Date().toLocaleString('fa-IR'));
    el('btn-refresh').disabled = false;
    el('btn-refresh').textContent = 'بررسی مجدد وضعیت';
  }

  document.addEventListener('DOMContentLoaded', function () {
    el('btn-refresh').addEventListener('click', refreshAll);
    refreshAll();
    setInterval(checkApi, 15000);
    setInterval(checkDb, 15000);
  });
})();
