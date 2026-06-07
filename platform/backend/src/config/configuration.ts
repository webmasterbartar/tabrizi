export default () => ({
  port: parseInt(process.env.PORT ?? '3000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  databaseUrl: process.env.DATABASE_URL,
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://127.0.0.1:5500',
  jwt: {
    secret: process.env.JWT_SECRET ?? 'dev-secret',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES ?? '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES ?? '7d',
  },
  /** تا قبل از آنلاین و SMS؛ در production باید false باشد */
  auth: {
    /** ورود با OTP — پیش‌فرض روشن مگر AUTH_OTP_ENABLED=false */
    otpEnabled:
      process.env.AUTH_OTP_ENABLED === 'true' ||
      (process.env.NODE_ENV !== 'production' &&
        process.env.AUTH_OTP_ENABLED !== 'false'),
    simpleLoginEnabled: process.env.AUTH_SIMPLE_LOGIN === 'true',
    /** production bootstrap: simple login only for ADMIN_PHONES */
    simpleLoginAdminOnly:
      process.env.NODE_ENV === 'production' &&
      process.env.AUTH_SIMPLE_LOGIN_ADMIN_ONLY === 'true',
    /** شماره‌هایی که هنگام ورود نقش ADMIN می‌گیرند (جداشده با کاما) */
    adminPhones: (process.env.ADMIN_PHONES ?? '')
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean),
    /** فقط توسعه: هر کاربر واردشده به پنل ادمین دسترسی می‌گیرد */
    devAnyAdmin:
      process.env.NODE_ENV !== 'production' &&
      process.env.ADMIN_DEV_ANY === 'true',
  },
  /** واریز فوری و خرید از کیف — فقط توسعه / تست */
  wallet: {
    testModeEnabled:
      process.env.WALLET_TEST_MODE === 'true' ||
      (process.env.NODE_ENV !== 'production' &&
        process.env.WALLET_TEST_MODE !== 'false'),
    /** معاملات و کیف واقعی (واریز با فیش، سفارش، …) — پیش‌فرض روشن در توسعه */
    mvpEnabled:
      process.env.MVP_MODE === 'true' ||
      process.env.NODE_ENV !== 'production' ||
      process.env.MVP_MODE !== 'false',
  },
  /** درگاه پرداخت آنلاین — فاز بعدی */
  paymentGateway: {
    enabled: process.env.PAYMENT_GATEWAY_ENABLED === 'true',
  },
  sms: {
    /** melipayamak | kavenegar */
    provider: (process.env.SMS_PROVIDER ?? 'melipayamak').toLowerCase(),
    melipayamakUsername: process.env.MELIPAYAMAK_USERNAME ?? '',
    melipayamakPassword: process.env.MELIPAYAMAK_PASSWORD ?? '',
    melipayamakFrom: process.env.MELIPAYAMAK_FROM ?? '',
    /** اختیاری — اگر الگوی OTP در پنل ثبت شده، bodyId را وارد کنید */
    melipayamakOtpBodyId: process.env.MELIPAYAMAK_OTP_BODY_ID ?? '',
    kavenegarApiKey: process.env.KAVENEGAR_API_KEY ?? '',
    kavenegarOtpTemplate: process.env.KAVENEGAR_OTP_TEMPLATE ?? 'verify',
  },
  integrations: {
    price: {
      apiUrl: process.env.PRICE_API_URL ?? '',
      apiKey: process.env.PRICE_API_KEY ?? '',
      fetchIntervalMs: parseInt(
        process.env.PRICE_FETCH_INTERVAL_MS ?? '2000',
        10,
      ),
    },
    accounting: {
      apiUrl: process.env.ACCOUNTING_API_URL ?? '',
      apiKey: process.env.ACCOUNTING_API_KEY ?? '',
      projectsPath: process.env.ACCOUNTING_PROJECTS_PATH ?? '/projects',
    },
  },
});
