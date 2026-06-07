# طلای تبریزی — Tabrizi Gold Platform

پلتفرم خرید و فروش طلا، کیف پول ریالی/طلایی، پنل مدیریت و API بک‌اند (NestJS + PostgreSQL).

## ساختار پروژه

| مسیر | توضیح |
|------|--------|
| `*.html` | صفحات فرانت (خانه، قیمت‌ها، کیف پول، پنل مدیر، …) |
| `assets/` | اسکریپت‌های کلاینت (`tabrizi-api.js`, `buy-modal.js`, …) |
| `backend/` | API نست‌جی‌اس، Prisma، احراز هویت JWT |
| `frontend/` | **React + Vite** (در حال مهاجرت از HTML استاتیک) |
| `font/` | فونت‌های پروژه |

## پیش‌نیاز

- **Node.js >= 20.19** یا **>= 22.12** (یا 24 LTS) — Prisma 7 روی نسخه‌های قدیمی‌تر کار نمی‌کند
- PostgreSQL
- npm

### راه‌اندازی یک‌جا (Windows)

```powershell
cd platform
.\scripts\setup-dev.ps1
```

یا دمو کامل (PostgreSQL + backend + frontend):

```powershell
cd platform
.\start-demo.ps1
```

### Backend — `nest` not recognized؟

```powershell
cd platform/backend
npm ci
npm run start:dev
```

اسکریپت‌ها از `npx nest` استفاده می‌کنند؛ اگر `node_modules` نباشد حتماً `npm ci` بزنید.

## راه‌اندازی بک‌اند

```bash
cd backend
cp .env.example .env
# DATABASE_URL و JWT_SECRET را در .env تنظیم کنید
npm ci
npx prisma generate
npx prisma migrate deploy   # یا prisma:migrate در توسعه
npm run start:dev
```

سرور: `http://localhost:3000` — صفحات HTML و API زیر `/api/v1`.

## راه‌اندازی فرانت React

```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173 (پروکسی API به :3000)
```

Build برای production (کپی خودکار در Docker به `backend/public/`):

```bash
cd frontend && npm run build
# سپس فایل‌های dist را در backend/public/ قرار دهید یا docker compose up --build
```

صفحات React: خانه، قیمت، کیف پول، سفارش، حواله، حساب، ورود OTP.

## راه‌اندازی فرانت قدیمی (HTML)

با همان سرور Nest (فایل‌های HTML از ریشه پروژه سرو می‌شوند) یا Live Server روی پورت 5500 با `CORS_ORIGIN` مناسب در `.env`. پنل مدیر فعلاً `admin.html` است.

## MVP (فعلی)

- ورود ساده یا **OTP** (`AUTH_OTP_ENABLED`)
- **واریز بانکی** با فیش → تأیید مدیر → شارژ ریال
- **برداشت** به شبای تأییدشده → تأیید مدیر
- **تبدیل** ریال↔طلا (ریال→طلا فوری؛ طلا→ریال با تأیید مدیر)
- خرید/فروش + فیش + پنل عملیات
- **حواله طلا** بین کاربران

## فاز بعدی (عمداً موکول)

- API قیمت خارجی (`PRICE_API_*`)
- API حسابداری (`ACCOUNTING_API_*`)
- **درگاه پرداخت آنلاین** (`PAYMENT_GATEWAY_ENABLED`)

## تست سریع (اختیاری)

- `WALLET_TEST_MODE=true` — واریز/برداشت فوری بدون تأیید مدیر

جزئیات بیشتر: `backend.md`

## امنیت

فایل `backend/.env` را **هرگز** در گیت commit نکنید. فقط `.env.example` نگه دارید.
