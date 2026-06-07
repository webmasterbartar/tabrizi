# سرور طلای تبریزی (NestJS)

> **این پروژه API عمومی برای دیگران نیست.** سرور داخلی سایت است و از دو API خارجی استفاده می‌کند: **قیمت طلا** و **سیستم حسابداری**.

## پیش‌نیاز

- Node.js 20+
- PostgreSQL 18 (نصب محلی، بدون Docker)
- **بدون Redis** (فعلاً)

## راه‌اندازی اولیه

### ۱. پسورد دیتابیس

فایل `backend/.env` را باز کنید و در `DATABASE_URL` پسورد کاربر `postgres` را بگذارید:

```
DATABASE_URL="postgresql://postgres:پسورد_شما@localhost:5432/tabrizi?schema=public"
```

### ۲. نصب وابستگی‌ها

```powershell
cd backend
npm install
```

### ۳. ساخت دیتابیس

```powershell
npm install pg dotenv
npm run db:setup
```

یا دستی در pgAdmin / psql:

```sql
CREATE DATABASE tabrizi;
```

### ۴. Migration و Prisma Client

```powershell
npx prisma migrate dev --name init
npx prisma generate
```

> پروژه از **Prisma 7** استفاده می‌کند؛ آدرس دیتابیس در `prisma.config.ts` و `.env` است.

### ۵. اجرای سرور

```powershell
npm run start:dev
```

## آدرس‌ها

| آدرس | توضیح |
|------|--------|
| **http://localhost:3000/** | پیش‌نمایش فارسی (وضعیت + لینک‌ها) |
| **http://localhost:3000/vorod.html** | صفحهٔ ورود (متصل به API) |
| **http://localhost:3000/hesab.html** | حساب کاربری (بعد از ورود) |
| **http://localhost:3000/admin.html** | پنل مدیریت (فقط نقش ADMIN) |
| http://localhost:3000/api/v1/health | وضعیت API |
| http://localhost:3000/api/v1/health/db | اتصال PostgreSQL |

فایل‌های پیش‌نمایش در پوشه `public/` هستند (`index.html`).

### صفحهٔ `http://localhost:3000/` سفید یا خالی است؟

۱. سرور را یک بار ببندید (`Ctrl+C`) و دوباره `npm run start:dev` بزنید.  
۲. در **Chrome یا Edge** باز کنید؛ مرورگر سادهٔ Cursor گاهی با هدرهای امنیتی صفحه را خالی نشان می‌دهد.  
۳. آدرس را بدون اسلش امتحان کنید: `http://127.0.0.1:3000`


## ساختار

```
public/              پیش‌نمایش فارسی (صفحه اصلی سرور)
src/
├── config/          تنظیمات env
├── prisma/          اتصال دیتابیس
├── health/          health check
└── main.ts
```

## احراز هویت (لوکال، بدون OTP)

در `.env` مقدار **`AUTH_SIMPLE_LOGIN=true`** بگذارید؛ سپس:

```http
POST http://localhost:3000/api/v1/auth/login
Content-Type: application/json

{ "phone": "09123456789" }
```

پاسخ شامل `accessToken` و `refreshToken` است. برای محافظت از production این گزینه را **`false`** کنید و بعداً OTP + SMS اضافه می‌شود.

## پنل مدیر

در `.env` شمارهٔ خود را در **`ADMIN_PHONES`** بگذارید (با کاما):

```
ADMIN_PHONES=09123456789
```

با اولین ورود همان شماره، نقش **ADMIN** می‌گیرد. سپس:

- **http://localhost:3000/admin.html** — داشبورد، سفارش‌ها، کاربران، اعلان‌ها
- API: `GET /api/v1/admin/dashboard/stats` و مسیرهای `admin/users`, `admin/orders`, `admin/announcements`, `admin/instruments`
- **محصولات و قیمت:** افزودن محصول، تغییر قیمت خرید/فروش، فعال/غیرفعال کردن — در پنل بخش «محصولات و قیمت»
- قیمت‌های سایت از دیتابیس خوانده می‌شوند: `GET /api/v1/prices` (عمومی)

## فازهای بعدی

1. ✅ زیرساخت + PostgreSQL + Health
2. ✅ ورود ساده + JWT؛ بعداً OTP + SMS
3. قیمت لحظه‌ای (WebSocket + EventEmitter)
4. کیف پول و سفارش‌ها
