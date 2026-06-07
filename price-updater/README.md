# Ana Gold Price Sync Service

سرویس مستقل برای دریافت لحظه‌ای قیمت محصولات از API Ana Gold، ذخیره در Redis و ارائه API داخلی به سایت اصلی.

## معماری

```
Ana Gold API
      ↓
Price Collector Worker
      ↓
Redis Cache (prices:products)
      ↓
Internal REST API
      ↓
Website
```

## پیش‌نیازها

- Node.js 20 LTS+
- Redis 7+
- Docker و Docker Compose (اختیاری)
- PM2 (برای production بدون Docker)

## نصب سریع

```bash
cp .env.example .env
# مقادیر ANA_GOLD_* و Redis را در .env تنظیم کنید

npm install
npm run build
npm start
```

## Docker

```bash
cp .env.example .env
docker compose up -d --build
```

سرویس روی پورت `3000` و Redis روی `6379` در دسترس است.

## PM2

```bash
npm run build
mkdir -p logs
pm2 start ecosystem.config.js
pm2 save
```

تنظیمات: `autorestart`, `max_memory_restart: 512M`.

## متغیرهای محیطی

| متغیر | توضیح | پیش‌فرض |
|--------|--------|---------|
| `PORT` | پورت API داخلی | `3000` |
| `REDIS_URL` | آدرس Redis | `redis://localhost:6379` |
| `REDIS_KEY_PRICES` | کلید Redis | `prices:products` |
| `ANA_GOLD_BASE_URL` | آدرس پایه API | **الزامی** |
| `ANA_GOLD_LOGIN_PATH` | مسیر لاگین | `/auth/login` |
| `ANA_GOLD_PRICES_PATH` | مسیر قیمت‌ها | `/api/prices` |
| `ANA_GOLD_USERNAME` | نام کاربری | — |
| `ANA_GOLD_PASSWORD` | رمز عبور | — |
| `ANA_GOLD_TOKEN` | توکن اولیه (اختیاری) | — |
| `ANA_GOLD_COOKIE` | کوکی اولیه (اختیاری) | — |
| `POLL_INTERVAL_SECONDS` | فاصله polling (حداقل 5) | `10` |
| `HTTP_TIMEOUT_MS` | تایم‌اوت HTTP | `30000` |

**امنیت:** توکن و کوکی فقط از ENV خوانده می‌شوند؛ Hardcode ممنوع است.

## API داخلی

### `GET /api/prices`

```json
{
  "status": "ok",
  "updated_at": "2026-05-30T08:59:57.000Z",
  "products": {
    "abshode_farda": {
      "buy_price": 77960000,
      "sell_price": 77760000,
      "updated_at": "08:59:57"
    }
  }
}
```

### `GET /health`

```json
{
  "status": "healthy",
  "last_sync": "2026-05-30T08:59:57.000Z",
  "api_connected": true,
  "redis_connected": true
}
```

وضعیت‌ها: `healthy`, `degraded`, `unhealthy` (HTTP 503).

## Redis

- **Key:** `prices:products` (قابل تغییر با ENV)
- **TTL:** بدون انقضا
- **Value:** JSON نقشه محصولات

## Price Collector

- Polling پیش‌فرض هر 10 ثانیه (قابل تنظیم؛ هرگز کمتر از 5 ثانیه)
- **Adaptive polling** در صورت کندی API: 10s → 20s → 30s → 60s
- **Exponential backoff** در خطا: 5s, 15s, 30s, 60s, 120s (حداکثر 5 تلاش)
- **Rate limit:** خواندن `x-ratelimit-limit` / `x-ratelimit-remaining`
- **Session:** در 401/403 — invalidate، login مجدد، ادامه بدون توقف

## لاگ و مانیتورینگ

رویدادهای ثبت‌شده:

- `request_success` / `request_failure`
- `rate_limit_warning`
- `login_failure`
- `session_expired`
- `redis_failure`

در production خروجی JSON (Winston) است.

## تست

```bash
npm test
npm run test:unit
npm run test:integration
```

## ساختار پروژه

```
src/
  ana/           # کلاینت Ana Gold
  api/           # Express routes
  collector/     # polling, retry, rate limit
  config/
  logger/
  redis/
  session/
  state/
  index.ts       # entry point
tests/
  unit/
  integration/
```

## یکپارچه‌سازی با سایت

سایت اصلی می‌تواند هر چند ثانیه یک‌بار `GET http://sync-service:3000/api/prices` را فراخوانی کند یا از همان Redis (در صورت دسترسی مشترک) بخواند.

## تست دستی API Ana Gold (با VPN)

اگر Agent به API دسترسی ندارد، مراحل curl/Postman در [docs/API_PROBE.md](docs/API_PROBE.md) را خودتان اجرا کنید و خروجی را برای تنظیم `.env` ارسال کنید.

## عیب‌یابی

| مشکل | اقدام |
|------|--------|
| `Login Failure` | `ANA_GOLD_USERNAME` / `PASSWORD` و مسیر login |
| `Session Expired` مکرر | اعتبار حساب یا فرمت پاسخ login |
| `Redis Failure` | `REDIS_URL` و دسترسی شبکه |
| Rate limit | فاصله polling را افزایش دهید |
| `503` روی health | آخرین sync و اتصال API/Redis را بررسی کنید |

## لایسنس

MIT
