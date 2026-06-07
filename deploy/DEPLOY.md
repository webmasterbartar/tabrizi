# راه‌اندازی production — طلای تبریزی

راهنمای کامل برای سرور + دامنه CDN. **بدون scp/ssh از داخل repo** — کد را خودتان روی سرور قرار دهید (Git، zip، پنل هاست).

---

## ۱) تصویر کلی — چه چیزی کجا اجرا می‌شود؟

```text
کاربر → https://دامنه-شما.com  (CDN + SSL)
              ↓
         Nginx روی سرور (پورت 80)
              ↓
    Docker: platform (سایت + API)
              ↓
    Docker: postgres (دیتابیس)
              ↑
    Docker: price-updater (قیمت Ana Gold)
```

| بخش | کار |
|-----|-----|
| **platform** | React + API + صفحات HTML |
| **price-updater** | قیمت لحظه‌ای Ana Gold (فقط داخل Docker) |
| **postgres** | دیتابیس |
| **Nginx** | دریافت ترافیک CDN و فرستادن به platform |
| **CDN** | SSL، cache، دامنه |

---

## ۲) CDN و دامنه (قبل از Docker)

### DNS در پنل CDN

| رکورد | نوع | مقدار |
|--------|-----|--------|
| `@` | A | IP سرور (مثلاً `185.19.201.152`) |
| `www` | A یا CNAME | همان IP یا `@` |

### SSL در CDN

- **Flexible:** CDN ↔ کاربر HTTPS، CDN ↔ سرور HTTP — روی سرور فقط Nginx پورت **80** کافی است.
- **Full:** CDN ↔ سرور هم HTTPS — روی سرور certbot یا SSL CDN روی origin لازم است.

برای شروع ساده: **Flexible + Nginx روی 80**.

### فایروال سرور

فقط این پورت‌ها باز باشند:

- **80** (HTTP از CDN)
- **443** (اگر SSL روی خود سرور دارید)
- **22** (مدیریت — محدود به IP خودتان بهتر است)

پورت **3000** نباید از اینترنت باز باشد — `docker-compose.yml` فقط روی `127.0.0.1:3000` bind می‌کند.

---

## ۳) آماده‌سازی سرور

### نصب Docker (یک بار)

```bash
curl -fsSL https://get.docker.com | sh
systemctl enable docker && systemctl start docker
docker compose version
```

### قرار دادن کد پروژه

پروژه را در مسیری مثل `/opt/tabrizi` یا `/root/tala` بگذارید (Git clone، آپلود zip، …).

```bash
cd /path/to/tala
ls docker-compose.yml platform price-updater
```

---

## ۴) فونت‌ها (یک بار)

```bash
chmod +x platform/scripts/download-fonts.sh
./platform/scripts/download-fonts.sh
ls platform/font/*.woff2
```

باید ۹ فایل `.woff2` ببینید.

---

## ۵) فایل `.env` (مهم‌ترین قدم)

```bash
cp .env.example .env
nano .env
```

### حداقل تنظیمات production

```env
POSTGRES_PASSWORD=یک-رمز-قوی-تصادفی
JWT_SECRET=حداقل-۳۲-کاراکتر-تصادفی-بلند
ADMIN_PHONES=09xxxxxxxxx

# دامنه واقعی — با https
CORS_ORIGIN=https://دامنه-شما.com

AUTH_SIMPLE_LOGIN=false
WALLET_TEST_MODE=false
AUTH_OTP_ENABLED=true

# توکن Ana Gold (از panel.ana-gold.com → Cookie access_token_web)
ANA_GOLD_ACCESS_TOKEN=...
ANA_GOLD_X_VERIFY=927272727

# SMS (برای OTP واقعی)
SMS_PROVIDER=melipayamak
MELIPAYAMAK_USERNAME=...
MELIPAYAMAK_PASSWORD=...
MELIPAYAMAK_FROM=...
```

`PRICE_API_URL` را دست نزنید — داخل Docker خودکار `http://price-updater:3000/api/prices` است.

---

## ۶) اجرای Docker

```bash
cd /path/to/tala
docker compose up -d --build
```

اولین بار ۱۰–۲۰ دقیقه طول می‌کشد.

### بررسی

```bash
docker compose ps
```

هر سه سرویس باید **Up** باشند.

```bash
curl http://127.0.0.1:3000/api/v1/health
curl http://127.0.0.1:3000/api/v1/prices
docker compose logs price-updater --tail 15
```

در لاگ price-updater باید `Request Success` ببینید.

---

## ۷) Nginx (اتصال CDN به Docker)

```bash
apt install -y nginx
cp deploy/nginx/tabrizi.conf /etc/nginx/sites-available/tabrizi
nano /etc/nginx/sites-available/tabrizi
```

`server_name` را عوض کنید:

```nginx
server_name domen-shoma.com www.domen-shoma.com;
```

فعال‌سازی:

```bash
ln -sf /etc/nginx/sites-available/tabrizi /etc/nginx/sites-enabled/tabrizi
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx
```

---

## ۸) تست نهایی

| تست | آدرس |
|-----|------|
| سایت | `https://دامنه-شما.com` |
| ورود | `https://دامنه-شما.com/login` |
| پنل مدیر | `https://دامنه-شما.com/admin` |
| API | `https://دامنه-شما.com/api/v1/health` |
| قیمت | `https://دامنه-شما.com/api/v1/prices` |

اولین ورود مدیر: شماره‌ای که در `ADMIN_PHONES` گذاشتید + OTP.

---

## ۹) به‌روزرسانی بعدی

```bash
cd /path/to/tala
git pull
docker compose build platform price-updater
docker compose up -d
```

Migration دیتابیس خودکار در startup platform اجرا می‌شود.

---

## ۱۰) عیب‌یابی

| علامت | علت احتمالی | کار |
|--------|-------------|-----|
| CDN 502 | platform بالا نیست | `docker compose logs platform` |
| سایت باز نمی‌شود | Nginx یا DNS | `nginx -t`، DNS در CDN |
| OTP نمی‌آید | SMS تنظیم نشده | `.env` ملی‌پیامک یا لاگ OTP در `docker compose logs platform` |
| قیمت خالی | توکن Ana Gold | `.env` → token جدید → `docker compose up -d price-updater` |
| فونت بد | فونت نیست | `./platform/scripts/download-fonts.sh` و rebuild |
| CORS خطا | دامنه در `.env` | `CORS_ORIGIN=https://دامنه-دقیق` |

---

## چک‌لیست قبل از live

- [ ] `.env` با رمزهای قوی پر شده
- [ ] `AUTH_SIMPLE_LOGIN=false` و `WALLET_TEST_MODE=false`
- [ ] `CORS_ORIGIN` = دامنه HTTPS
- [ ] `ANA_GOLD_ACCESS_TOKEN` معتبر
- [ ] فونت‌ها دانلود شده
- [ ] `docker compose ps` همه Up
- [ ] Nginx `server_name` درست
- [ ] CDN → IP سرور درست
- [ ] SSL CDN فعال
