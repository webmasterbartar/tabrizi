# راهنمای تست دستی API Ana Gold

چون Agent به VPN شما دسترسی ندارد، این درخواست‌ها را **خودتان** (Postman، curl، یا مرورگر DevTools) اجرا کنید و خروجی را برای تنظیم `.env` و در صورت نیاز اصلاح parser ارسال کنید.

---

## ۱) لاگین — دریافت Token / Cookie

```bash
curl -i -X POST "https://BASE_URL/LOGIN_PATH" ^
  -H "Content-Type: application/json" ^
  -d "{\"username\":\"YOUR_USER\",\"password\":\"YOUR_PASS\"}"
```

**جایگزین‌ها در `.env`:**
- `ANA_GOLD_BASE_URL` = فقط origin (مثلاً `https://api.anexample.com`)
- `ANA_GOLD_LOGIN_PATH` = مسیر لاگین (مثلاً `/auth/login`)

**چیزهایی که باید برای من بفرستید:**
1. Status code
2. کل body (JSON)
3. هدر `Set-Cookie` (اگر هست)
4. نام فیلد توکن در JSON (مثلاً `token`, `access_token`, `data.token`)

---

## ۲) دریافت قیمت‌ها

بعد از لاگین، یکی از این دو حالت را تست کنید:

### حالت A — Bearer Token

```bash
curl -i "https://BASE_URL/PRICES_PATH" ^
  -H "Authorization: Bearer YOUR_TOKEN"
```

### حالت B — Cookie

```bash
curl -i "https://BASE_URL/PRICES_PATH" ^
  -H "Cookie: YOUR_COOKIE_STRING"
```

**در `.env`:**
- `ANA_GOLD_PRICES_PATH` = مسیر قیمت (مثلاً `/api/prices` یا `/v1/products/prices`)

**چیزهایی که باید بفرستید:**
1. Status code
2. نمونه کامل JSON پاسخ (حداقل ۲ محصول)
3. هدرهای `x-ratelimit-limit` و `x-ratelimit-remaining` (اگر وجود دارد)

---

## ۳) تست انقضای Session (اختیاری)

Token را عمداً غلط بگذارید:

```bash
curl -i "https://BASE_URL/PRICES_PATH" ^
  -H "Authorization: Bearer invalid"
```

**انتظار سرویس ما:** status `401` یا `403` → relogin خودکار.

بفرستید: status code واقعی API.

---

## ۴) تست سرویس داخلی (بعد از `npm start`)

```bash
curl http://localhost:3000/health
curl http://localhost:3000/api/prices
```

---

## قالب پیشنهادی پاسخ به Agent

```
BASE_URL: ...
LOGIN_PATH: ... → status: ... body: {...} set-cookie: ...
PRICES_PATH: ... → status: ... body: {...} rate-limit headers: ...
```

با این اطلاعات مسیرها، فرمت login body و parser قیمت دقیق تنظیم می‌شود.
