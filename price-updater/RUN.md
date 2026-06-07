# اجرای سریع — Ana Gold Sync (بدون Redis / بدون Docker)

## ۱) نصب و اجرا

```powershell
cd price-updater
npm install
npm run dev
```

قیمت‌ها در فایل `data/prices.json` ذخیره می‌شوند.

## ۲) احراز هویت Ana Gold (الزامی)

ربات **بدون** توکن یا نام کاربری/رمز Ana Gold کار نمی‌کند.

### روش A — ورود خودکار (توصیه می‌شود)

در `.env`:

```env
ANA_GOLD_USERNAME=نام_کاربری_یا_موبایل
ANA_GOLD_PASSWORD=رمز_عبور
# اگر با شماره موبایل لاگین می‌کنید:
ANA_GOLD_PHONE=09123456789
```

ربات هر بار که session منقضی شود، خودش دوباره login می‌کند — **نیازی به مرورگر نیست**.

### روش B — کوکی مرورگر

1. وارد https://panel.ana-gold.com شوید
2. DevTools → Application → Cookies → `access_token_web`
3. مقدار را در `.env` → `ANA_GOLD_ACCESS_TOKEN` بگذارید
4. ربات را restart کنید

## ۳) اگر از اکانت Ana Gold خارج شده‌اید

این همان خطایی است که در لاگ می‌بینید:

```
Login Failure / Unauthorized (401)
```

**کارهایی که باید انجام دهید:**

1. **دوباره به panel.ana-gold.com وارد شوید** — اگر نمی‌توانید، با پشتیبانی Ana Gold تماس بگیرید (اکانت ممکن است مسدود یا منقضی شده باشد).
2. **روش A را ترجیح دهید:** `ANA_GOLD_USERNAME` + `ANA_GOLD_PASSWORD` در `.env` — ربات دیگر به session مرورگر وابسته نیست.
3. اگر فقط کوکی دارید: token جدید بگیرید و `ANA_GOLD_ACCESS_TOKEN` را به‌روز کنید.
4. ربات را restart کنید: `Ctrl+C` سپس `npm run dev`

ربات بعد از خطای auth، **۵ دقیقه** polling را متوقف می‌کند تا درخواست تکراری نزند.

## ۴) تست

```powershell
curl http://localhost:3001/health
curl http://localhost:3001/api/prices
curl http://localhost:3001/api/products
```

در `/health` فیلد `auth` وضعیت احراز هویت را نشان می‌دهد.

## ۵) Development (hot reload)

```powershell
$env:PORT=3001
npm run dev
```
