# مستندات بک‌اند — طلای تبریزی

> **نسخه سند:** 1.0  
> **فریمورک:** NestJS 11 + TypeScript  
> **دیتابیس:** PostgreSQL 18 (محلی، بدون Docker)  
> **وضعیت:** زیرساخت + ورود فرانت؛ **اسکیمای دیتابیس کامل** (۲۳ مدل). پلتفرم **API عمومی ندارد** — فقط از API شرکت قیمت طلا و API سیستم حسابداری استفاده می‌کند.

---

## فهرست

1. [هدف و اصول کلی](#هدف-و-اصول-کلی)
2. [وضعیت فعلی پروژه](#وضعیت-فعلی-پروژه)
3. [معماری سیستم](#معماری-سیستم)
4. [تکنولوژی‌ها](#تکنولوژی‌ها)
5. [ساختار پوشه‌ها](#ساختار-پوشه‌ها)
6. [راه‌اندازی و اجرا](#راه‌اندازی-و-اجرا)
7. [متغیرهای محیطی](#متغیرهای-محیطی)
8. [یکپارچه‌سازی با فرانت (وب‌سایت HTML)](#یکپارچه‌سازی-با-فرانت-وب‌سایت-html)
9. [سیستم قیمت (API خارجی + Real-time)](#سیستم-قیمت-api-خارجی--real-time)
10. [موجودیت‌های دیتابیس](#موجودیت‌های-دیتابیس)
11. [ماژول‌های NestJS](#ماژول‌های-nestjs)
12. [APIهای خارجی (قیمت + حسابداری)](#apiهای-خارجی-قیمت--حسابداری)
13. [مسیرهای داخلی سرور (فقط فرانت)](#مسیرهای-داخلی-سرور-فقط-فرانت)
14. [احراز هویت و امنیت](#احراز-هویت-و-امنیت)
15. [فازبندی توسعه](#فازبندی-توسعه)

---

## هدف و اصول کلی

**طلای تبریزی پلتفرم وب است — API عمومی برای دیگران ندارد.**

| منبع | نقش |
|------|-----|
| **API شرکت قیمت طلا** (`PRICE_API_*`) | نرخ لحظه‌ای — ما مصرف‌کننده‌ایم |
| **API سیستم حسابداری** (`ACCOUNTING_API_*`) | پروژه‌ها / دفتر — ما مصرف‌کننده‌ایم |
| **سرور NestJS + PostgreSQL** | منطق سایت، کاربر، سفارش، کیف — فقط برای فرانت HTML |
| **صفحات HTML** | UI؛ از مسیرهای داخلی `/api/v1/...` (JWT) استفاده می‌کنند |

**اصول:**

- قیمت روی UI از **API خارجی قیمت** (ماژول `integrations/price`) می‌آید.
- پروژه‌ها از **API حسابداری** (`integrations/accounting`) — پس از دریافت مستندات همان شرکت.
- عملیات مالی فقط با ثبت در PostgreSQL.
- **Swagger و قرارداد API عمومی حذف شده** — تست از خود سایت.

---

## وضعیت فعلی پروژه

| بخش | وضعیت |
|-----|--------|
| پروژه NestJS در `backend/` | ✅ |
| PostgreSQL + دیتابیس `tabrizi` | ✅ |
| Prisma 7 + migrationها | ✅ |
| **اسکیمای کامل دامنه** (`users` تا `support_tickets`؛ ۲۳ مدل) | ✅ |
| Health Check | ✅ |
| Swagger / API عمومی | ❌ حذف — پلتفرم API ارائه نمی‌دهد |
| اتصال API قیمت خارجی | ⏳ اسکلت `integrations/price` |
| اتصال API حسابداری | ⏳ اسکلت `integrations/accounting` |
| Auth (ورود ساده + JWT، بدون OTP فعلاً) | ✅ پایه |
| قیمت API + WebSocket | ⏳ فاز ۴ |
| Orders / Wallet / Transfers | ⏳ فاز ۵–۷ |

---

## معماری سیستم

```mermaid
flowchart TB
    subgraph Frontend["فرانت (HTML + JS)"]
        ASLI[asli.html]
        QEIMAT[qeimat.html]
        KIF[kif.html]
        DR[dr.html]
        HAV[havale.html]
        VOR[vorod.html]
        BUY[buy-modal.js]
    end

    subgraph Backend["سرور داخلی NestJS"]
        WEB[مسیرهای داخلی /api/v1]
        INT[integrations]
        PG[(PostgreSQL)]
    end

    subgraph External["APIهای خارجی — فقط مصرف"]
        PRICE_API[API شرکت قیمت طلا]
        ACC_API[API سیستم حسابداری]
    end

    ASLI & QEIMAT & KIF & DR & HAV & VOR & BUY --> WEB
    WEB --> PG
    INT --> PRICE_API
    INT --> ACC_API
    WEB --> INT
```

**جریان قیمت لحظه‌ای (بدون Redis):**

```
API خارجی (tgju / منبع اختصاصی)
    → هر PRICE_FETCH_INTERVAL_MS (پیش‌فرض 2000ms)
    → PriceFetcherService
    → به‌روزرسانی In-Memory Cache
    → emit('price.updated')
    → PricesGateway → Socket.IO → مرورگر
```

---

## تکنولوژی‌ها

| لایه | انتخاب | توضیح |
|------|--------|--------|
| Runtime | Node.js 22+ | |
| Framework | NestJS 11 | ماژولار، DI، Swagger |
| زبان | TypeScript | |
| ORM | Prisma 7 | `prisma.config.ts` + adapter-pg |
| DB | PostgreSQL 18 | محلی |
| Cache | cache-manager (memory) | بدون Redis |
| Pub/Sub داخلی | @nestjs/event-emitter | broadcast قیمت |
| Real-time | Socket.IO | قیمت و اعلان |
| زمان‌بندی | @nestjs/schedule | fetch قیمت |
| Auth | JWT + refresh در DB؛ OTP بعداً | بدون Redis |
| اعتبارسنجی | class-validator | |
| مستندات | Swagger | `/docs` |
| فایل | filesystem محلی | فیش بانکی — `uploads/` |
| **استفاده نمی‌شود** | Docker, Redis | طبق تصمیم پروژه |

---

## ساختار پوشه‌ها

```
tabrizi/
├── backend.md                 ← این سند
├── asli.html                  ← فرانت
├── qeimat.html
├── kif.html
├── ...
└── backend/
    ├── .env                   ← تنظیمات محلی (در git نیست)
    ├── .env.example
    ├── prisma/
    │   ├── schema.prisma
    │   └── migrations/
    ├── prisma.config.ts
    ├── scripts/
    │   └── create-database.js
    └── src/
        ├── main.ts
        ├── app.module.ts
        ├── config/
        │   └── configuration.ts
        ├── prisma/
        │   ├── prisma.module.ts
        │   └── prisma.service.ts
        ├── health/            ← ✅ پیاده‌سازی شده
        ├── auth/               ← فاز ۲
        ├── users/
        ├── instruments/
        ├── prices/
        ├── realtime/
        ├── wallet/
        ├── orders/
        ├── transfers/
        ├── notifications/
        ├── bank-accounts/
        ├── kyc/
        ├── support/
        └── uploads/
```

---

## راه‌اندازی و اجرا

### پیش‌نیاز

- Node.js 20+
- PostgreSQL 18 (سرویس در حال اجرا)

### دستورات

```powershell
cd backend
npm install
npm run db:setup          # یک‌بار: ساخت دیتابیس tabrizi
npx prisma migrate dev    # اعمال migrationها
npm run start:dev         # توسعه با hot-reload
```

### آدرس‌های مفید

| URL | توضیح |
|-----|--------|
| **`http://localhost:3000/`** | **پیش‌نمایش فارسی** — وضعیت API، دیتابیس، لینک Swagger |
| `http://localhost:3000/api/v1/health` | وضعیت API |
| `http://localhost:3000/api/v1/health/db` | اتصال PostgreSQL |
| `http://localhost:3000/docs` | Swagger UI |

اگر در مرورگر داخلی IDE صفحهٔ پیش‌نمایش سفید بود، در **Chrome یا Edge** همان آدرس را باز کنید (`ServeStaticModule` + تنظیم Helmet برای iframe).

### Build تولید

```powershell
npm run build
npm run start:prod
```

---

## متغیرهای محیطی

فایل: `backend/.env` (از `.env.example` کپی کنید)

| متغیر | الزامی | پیش‌فرض | توضیح |
|--------|--------|---------|--------|
| `PORT` | خیر | `3000` | پورت API |
| `NODE_ENV` | خیر | `development` | |
| `DATABASE_URL` | **بله** | — | `postgresql://postgres:PASSWORD@localhost:5432/tabrizi` |
| `CORS_ORIGIN` | خیر | `http://127.0.0.1:5500` | آدرس فرانت (Live Server) |
| `JWT_SECRET` | بله (prod) | — | کلید امضای توکن |
| `JWT_ACCESS_EXPIRES` | خیر | `15m` | |
| `JWT_REFRESH_EXPIRES` | خیر | `7d` | |
| **`AUTH_SIMPLE_LOGIN`** | **بله (لوکال)** | `false` | **`true`** = ورود فقط با شماره موبایل بدون OTP (تا قبل آنلاین) |
| `PRICE_API_URL` | فاز ۴ | — | URL منبع قیمت خارجی |
| `PRICE_FETCH_INTERVAL_MS` | خیر | `2000` | فاصله به‌روزرسانی (ms) |
| `SMS_API_KEY` | فاز ۲ | — | کاوه‌نگار / ملی‌پیام |
| `UPLOAD_DIR` | خیر | `./uploads` | مسیر فیش‌ها |

> **امنیت:** پسورد PostgreSQL فقط در `.env` نگهداری شود و هرگز در git یا این سند commit نشود.

---

## یکپارچه‌سازی با فرانت (وب‌سایت HTML)

### Base URL

```text
Development: http://localhost:3000/api/v1
WebSocket:   ws://localhost:3000/prices   (namespace — فاز ۴)
```

### نقشه صفحه → API

| صفحه فرانت | قابلیت UI | Endpointهای مرتبط (برنامه‌ریزی) |
|------------|-----------|----------------------------------|
| `vorod.html` | ورود موبایل | `POST /auth/login` (با `AUTH_SIMPLE_LOGIN=true`)؛ بعداً OTP |
| `cod.html` | (آینده) تایید OTP | فعلاً استفاده نمی‌شود |
| `asli.html` | داشبورد، قیمت زنده، خرید/فروش | `GET /prices`, `GET /wallet/summary`, `WS price:tick`, `POST /orders` |
| `qeimat.html` | لیست قیمت، فیلتر، نمودار | `GET /instruments`, `GET /prices`, `GET /prices/:id/history`, `WS` |
| `kif.html` | موجودی، واریز، برداشت، تبدیل | `GET /wallet`, `POST /wallet/deposit`, `POST /wallet/withdraw`, `POST /wallet/convert` |
| `dr.html` | لیست درخواست‌ها | `GET /orders`, `GET /orders/:id` |
| `havale.html` | ثبت حواله | `POST /transfers` |
| `havaleha.html` | تاریخچه حواله | `GET /transfers` |
| `hesab.html` | پروفایل، بانک، KYC، امنیت | `GET/PATCH /me`, `GET/POST /me/bank-accounts`, `POST /kyc`, `POST /support/tickets` |
| `elanat.html` | اعلانات | `GET /notifications`, `PATCH /notifications/read-all` |
| `assets/buy-modal.js` | مودال خرید/فروش | `POST /orders`, `POST /uploads/receipt` |

### قوانین اتصال فرانت

1. **هدر Authorization:** `Bearer <access_token>` برای همه routeهای محافظت‌شده.
2. **Content-Type:** `application/json` برای body؛ `multipart/form-data` برای آپلود فیش.
3. **اعداد فارسی:** فرانت قبل از ارسال به API اعداد را به انگلیسی تبدیل کند (`۴۲۸۵۰۰۰۰` → `42850000`).
4. **قیمت خرید/فروش:** هنگام `POST /orders` سرور قیمت را **قفل می‌کند** (مثلاً ۳۰ ثانیه) تا از اختلاف با نمایش UI جلوگیری شود.
5. **WebSocket:** پس از login، کلاینت با همان token به namespace قیمت وصل می‌شود.

### فایل پیشنهادی مشترک فرانت

```text
assets/api.js          ← wrapper برای fetch + token + خطا
assets/prices-ws.js    ← اتصال Socket.IO قیمت
```

---

## سیستم قیمت (API خارجی + Real-time)

### دو منبع قیمت

| نوع | منبع | کاربرد |
|-----|------|--------|
| **خارجی** | `PRICE_API_URL` (مثلاً tgju، API اختصاصی کارفرما) | طلای جهانی، مظنه، آب‌شده |
| **داخلی** | جدول `instruments` + `spread` ادمین | محصولات سایت (۱۸ عیار، سکه، شمش) — قیمت خرید/فروش از فرمول روی مظنه |

### فرمول نمونه (محصولات داخلی)

```text
قیمت_فروش = مظنه_پایه × ضریب_عیار × (1 + spread_sell)
قیمت_خرید  = مظنه_پایه × ضریب_عیار × (1 - spread_buy)
```

### سرویس‌های بک‌اند (فاز ۴)

| سرویس | مسئولیت |
|--------|---------|
| `PriceFetcherService` | Cron هر N ms — فراخوانی API خارجی |
| `PriceCacheService` | نگه‌داری آخرین قیمت‌ها در memory |
| `InstrumentsService` | CRUD محصولات + spread |
| `PricesGateway` | broadcast رویداد `price:tick` |

### REST — قیمت

| متد | مسیر | توضیح |
|-----|------|--------|
| GET | `/prices` | همه نرخ‌های فعلی (برای `qeimat.html`, هدر) |
| GET | `/prices/:instrumentId` | جزئیات یک محصول |
| GET | `/prices/:instrumentId/history` | سری زمانی نمودار (`?range=1d\|7d\|30d`) |
| GET | `/instruments` | لیست محصولات + متادیتا |

### پاسخ نمونه `GET /prices`

```json
{
  "updatedAt": "2026-05-19T08:11:17.000Z",
  "source": "external",
  "items": [
    {
      "id": "gold-18k",
      "name": "طلای ۱۸ عیار",
      "category": "gold",
      "unit": "gram",
      "buy": 42850000,
      "sell": 42900000,
      "changePercent": 0.42,
      "direction": "up"
    }
  ]
}
```

---

## موجودیت‌های دیتابیس

> **منبع حقیقت:** فایل `backend/prisma/schema.prisma` — با مرور دقیق تمام صفحات HTML و `buy-modal.js` هم‌راستا شده است.  
> Migration اعمال‌شده: `20260519084014_full_domain_model` (نام در محیط شما ممکن است متفاوت باشد).

### نقشهٔ فرانت → جدول

| بخش فرانت | جدول(های) اصلی |
|-----------|------------------|
| `vorod.html` / `cod.html` | `users`, `otp_codes`, بعداً `refresh_tokens`, `user_sessions` |
| `hesab.html` (پروفایل، بانک، ترجیحات، امنیت، پشتیبانی، خروج) | `users`, `user_preferences`, `bank_accounts`, `user_sessions`, `support_tickets` |
| `kif.html` (موجودی، واریز کارت/شناسه، برداشت، تبدیل، تراکنش‌ها) | `wallets`, `ledger_entries`, `deposit_requests`, `withdrawal_requests`, `convert_requests` |
| `qeimat.html` / هدر قیمت | `instruments`, `price_quotes`, `price_history_bars` |
| `buy-modal.js` / `dr.html` | `instruments`, `orders`, `order_status_events`, `platform_receiving_accounts`, `file_assets` |
| `havale.html` / `havaleha.html` | `gold_transfers`, `instruments` (نوع حواله) |
| `elanat.html` | `notifications`, `user_price_alerts` (نوع PRICE_ALERT) |
| بنر بازار `asli.html` | `announcements` |

### جداول و نقش هر کدام

| مدل Prisma | نقش |
|------------|-----|
| **User** | کاربر؛ فیلدهای پروفایل + `role` (USER/ADMIN/SUPER_ADMIN) + `daily_withdraw_limit_rial` (سقف KYC در UI) |
| **UserPreference** | اعلان قیمت، پیامک درخواست‌ها، ورود دو مرحله‌ای |
| **OtpCode** | OTP بدون Redis |
| **RefreshToken** | JWT refresh امن |
| **UserSession** | نشست/دستگاه (آخرین ورود، چند دستگاه) |
| **BankAccount** | شبا/بانک کاربر و وضعیت تأیید |
| **Wallet** | موجودی ریال، طلا، طلای قابل فروش، طلای رزرو (هم‌خوان با کارت‌های `kif.html`) |
| **LedgerEntry** | دفتر کل؛ انواع DEPOSIT، WITHDRAW، BUY/SELL، CONVERT، TRANSFER، RESERVE و … |
| **DepositRequest** | واریز با «کارت بانکی» یا «شناسه‌دار» |
| **WithdrawalRequest** | برداشت به شبای تأییدشده |
| **ConvertRequest** | تبدیل ریال↔طلا با نرخ ذخیره‌شده |
| **Instrument** | نماد محصول (عیار، سکه، شمش)، دسته، واحد گرم/عدد، spread اختیاری |
| **PriceQuote** | قیمت خرید/فروش لحظه‌ای per نماد + منبع |
| **PriceHistoryBar** | کندل/نقطه برای نمودار (`qeimat.html`) |
| **PlatformReceivingAccount** | حساب‌های مقصد چرخشی پلتفرم (جایگزین آرایهٔ ثابت در `buy-modal.js`) |
| **FileAsset** | فیش و مدارک (مسیر ذخیره، MIME، حجم) |
| **Order** | سفارش خرید/فروش؛ روش پرداخت، قیمت قف‌شده، فیش، سقف/تأیید کارفرما، مقصد واریز snapshot |
| **OrderStatusEvent** | تایم‌لاین همان «مسیر وضعیت» در `dr.html` |
| **GoldTransfer** | حواله طلا؛ گیرنده، کارمزد، وضعیت، کد پیگیری |
| **Notification** | اعلان شامل نوع SYSTEM و PRICE_ALERT و … |
| **UserPriceAlert** | «قیمت هدف» در `elanat.html` |
| **Announcement** | پیام/بنر بازار داشبورد |
| **SupportTicket** | تیکت پشتیبانی با دسته KYC / WITHDRAWAL / ORDER |

### شمارش برای اطمینان

در اسکیمای فعلی **۲۳ مدل** جدا از enumها تعریف شده است.

### enumهای مهم (هم‌خوان با UI)

**سفارش (`OrderStatus`):**  
`DRAFT` → `PENDING_REVIEW` → در صورت نیاز `AWAITING_RECEIPT` → `APPROVED` → `SETTLED`، یا `REJECTED` / `CANCELLED`.

**حواله (`TransferStatus`):**  
`PENDING` → `COMPLETED` | `CANCELLED` | `FAILED`.

**دفتر کل (`LedgerEntryType`):**  
شامل `DEPOSIT`, `WITHDRAW`, `BUY_GOLD`, `SELL_GOLD`, `CONVERT_*`, `TRANSFER_*`, `RESERVE_GOLD`, `RELEASE_RESERVE`, `FEE`, `ADJUSTMENT` و غیره — برای گزارش‌گیری و حساسیت مالی.

---
## ماژول‌های NestJS

| ماژول | فاز | مسئولیت |
|--------|-----|---------|
| `HealthModule` | ۱ ✅ | health + db check |
| `PrismaModule` | ۱ ✅ | اتصال global |
| `AuthModule` | ۲ ✅ | JWT، refresh، ورود ساده؛ OTP بعداً |
| `UsersModule` | ۲–۳ | پروفایل، ترجیحات |
| `KycModule` | ۳ | احراز هویت |
| `BankAccountsModule` | ۳ | حساب بانکی |
| `IntegrationsModule` | ۳ ⏳ | کلاینت API قیمت + حسابداری |
| `PricesModule` | ۴ | نمایش قیمت روی UI (از cache خارجی) |
| `WalletModule` | ۵ | کیف + ledger |
| `OrdersModule` | ۶ | خرید/فروش |
| `UploadsModule` | ۶ | فیش |
| `TransfersModule` | ۷ | حواله |
| `NotificationsModule` | ۷ | اعلان + push WS |
| `AnnouncementsModule` | ۷ | بنر |
| `SupportModule` | ۸ | تیکت |
| `AdminModule` | ۸+ | پنل ادمین (آینده) |

---

## APIهای خارجی (قیمت + حسابداری)

تنها اتصال‌های HTTP به **خارج از سازمان** — کد در `backend/src/integrations/`.

### ۱) API شرکت قیمت طلا

| متغیر env | توضیح |
|-----------|--------|
| `PRICE_API_URL` | آدرس endpoint شرکت |
| `PRICE_API_KEY` | کلید (در صورت نیاز) |
| `PRICE_FETCH_INTERVAL_MS` | فاصلهٔ واکشی (پیش‌فرض ۲۰۰۰ms) |

سرویس: `PriceIntegrationService` — هر چند ثانیه واکشی، cache در حافظه، بعداً به `qeimat.html` / `asli.html` push می‌شود.

### ۲) API سیستم حسابداری

| متغیر env | توضیح |
|-----------|--------|
| `ACCOUNTING_API_URL` | پایهٔ آدرس سیستم حسابداری |
| `ACCOUNTING_API_KEY` | کلید |
| `ACCOUNTING_PROJECTS_PATH` | مسیر لیست پروژه‌ها (پیش‌فرض `/projects`) |

سرویس: `AccountingIntegrationService` — `listProjects()` و متدهای بعدی **بعد از دریافت مستندات همان شرکت** تکمیل می‌شوند.

---

## مسیرهای داخلی سرور (فقط فرانت)

پیشوند `/api/v1` — **برای مصرف توسط HTML خودمان**، نه محصول API برای مشتری ثالث.

| وضعیت | مسیر | توضیح |
|--------|------|--------|
| ✅ | `GET /health`, `GET /health/db` | سلامت سرور و DB |
| ✅ | `POST /auth/login`, `refresh`, `logout`, `GET /auth/me` | ورود فرانت |
| ⏳ | بقیه (wallet, orders, …) | با پیشرفت صفحات HTML |

کلاینت فرانت: `assets/tabrizi-api.js` — ورود و توکن.

---

## احراز هویت و امنیت

### جریان ورود فعلی (بدون OTP)

تا قبل از آنلاین شدن و اتصال پیامک، با **`AUTH_SIMPLE_LOGIN=true`** کاربر فقط شماره می‌زند و مستقیماً توکن می‌گیرد.

```mermaid
sequenceDiagram
    participant U as کاربر
    participant F as vorod.html
    participant A as سرور داخلی
    participant DB as PostgreSQL

    U->>F: شماره موبایل
    F->>A: POST /auth/login
    A->>DB: ایجاد/پیدا کردن کاربر + Wallet + Preference
    A->>F: accessToken + refreshToken
```

**بعداً (با SMS):** همان جدول `otp_codes` و مسیرهای `/auth/otp/*` اضافه می‌شوند؛ در آن زمان `AUTH_SIMPLE_LOGIN` را `false` کنید.

### JWT

- **Access:** کوتاه‌مدت (۱۵ دقیقه) — در header
- **Refresh:** بلندمدت (۷ روز) — httpOnly cookie یا localStorage (تصمیم فاز ۲)

### سایر اقدامات

- Rate limit روی auth (`@nestjs/throttler`)
- بعد از OTP: Hash کد با **argon2** و محدودیت تلاش
- Helmet + CORS محدود به `CORS_ORIGIN`
- اعتبارسنجی ورودی با `class-validator`
- لاگ عملیات مالی (audit trail در `ledger_entries`)

---

## فرمت پاسخ و خطاها

### موفق

```json
{
  "success": true,
  "data": { },
  "meta": { "page": 1, "total": 42 }
}
```

### خطا

```json
{
  "success": false,
  "error": {
    "code": "INSUFFICIENT_BALANCE",
    "message": "موجودی ریالی کافی نیست.",
    "statusCode": 400
  }
}
```

### کدهای خطای رایج

| code | HTTP | معنی |
|------|------|------|
| `VALIDATION_ERROR` | 400 | ورودی نامعتبر |
| `UNAUTHORIZED` | 401 | توکن نادرست/منقضی |
| `FORBIDDEN` | 403 | بدون دسترسی؛ مثلاً وقتی `AUTH_SIMPLE_LOGIN=false` و `/auth/login` صدا زده شود |
| `NOT_FOUND` | 404 | |
| `OTP_EXPIRED` | 400 | (آینده OTP) کد منقضی |
| `OTP_MAX_ATTEMPTS` | 429 | (آینده OTP) تلاش زیاد |
| `PRICE_STALE` | 409 | قیمت قدیمی — دوباره درخواست |
| `INSUFFICIENT_BALANCE` | 400 | موجودی کم |
| `ORDER_NOT_CANCELLABLE` | 400 | |

---

## فازبندی توسعه

| فاز | محتوا | خروجی برای فرانت |
|-----|--------|------------------|
| **۱** ✅ | NestJS, Prisma, Health, DB | `/health` |
| **۲** | Auth ورود ساده + JWT (OTP بعد از SMS) | `vorod.html` |
| **۳** | Users, KYC, Bank | `hesab.html` |
| **۴** ⭐ | Prices API خارجی + WS + Instruments | `qeimat.html`, `asli.html` (قیمت زنده) |
| **۵** | Wallet + Ledger | `kif.html` |
| **۶** | Orders + Upload | `buy-modal.js`, `dr.html` |
| **۷** | Transfers + Notifications | `havale*.html`, `elanat.html` |
| **۸** | Support, تست E2E, hardening | کل سایت |

---

## نمونه اتصال از فرانت

### `assets/api.js` (پیشنهادی)

```javascript
const API_BASE = 'http://localhost:3000/api/v1';

async function api(path, options = {}) {
  const token = localStorage.getItem('accessToken');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const json = await res.json();
  if (!res.ok) throw json.error ?? { message: res.statusText };
  return json.data ?? json;
}

// مثال: قیمت‌ها
export const getPrices = () => api('/prices');

// مثال: ثبت سفارش
export const createOrder = (body) =>
  api('/orders', { method: 'POST', body: JSON.stringify(body) });
```

### جایگزینی داده ثابت در `qeimat.html`

**قبل (استاتیک در HTML):**  
قیمت‌ها hardcode در کارت‌ها.

**بعد:**

```javascript
const { items } = await getPrices();
items.forEach(renderPriceCard);
// + Socket برای price:tick
```

### هدر زنده در همه صفحات

```javascript
socket.on('price:tick', ({ items }) => {
  const g24 = items.find((i) => i.id === 'gold-24k');
  if (g24) document.getElementById('header-gold-24').textContent = formatRial(g24.sell);
});
```

---

## چک‌لیست قبل از اتصال فرانت به production

- [ ] `DATABASE_URL` و `JWT_SECRET` امن در سرور
- [ ] `CORS_ORIGIN` = دامنه واقعی سایت
- [ ] HTTPS روی API و WebSocket (wss)
- [ ] `PRICE_API_URL` پایدار و مانیتور شده
- [ ] SMS و درگاه پرداخت در production keys
- [ ] Backup روزانه PostgreSQL
- [ ] Rate limit روی login و (بعداً) OTP

---

## مراجع داخل پروژه

| فایل | توضیح |
|------|--------|
| `backend/README.md` | راهنمای کوتاه اجرا |
| `backend/prisma/schema.prisma` | اسکیمای فعلی DB |
| `backend/.env.example` | نمونه env |
| `http://localhost:3000/docs` | Swagger زنده پس از `npm run start:dev` |

---

*آخرین به‌روزرسانی سند: ۱۹ می ۲۰۲۶ — هم‌راستا با فاز ۱ بک‌اند*
