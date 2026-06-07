import { ConfigService } from '@nestjs/config';

const WEAK_JWT_SECRETS = new Set(['dev-secret', 'change-this-to-a-long-random-string']);

export function validateConfig(config: ConfigService): void {
  const nodeEnv = config.get<string>('nodeEnv', 'development');
  const databaseUrl = config.get<string>('databaseUrl');
  const jwtSecret = config.get<string>('jwt.secret', '');

  if (!databaseUrl?.trim()) {
    throw new Error('DATABASE_URL is required');
  }

  if (nodeEnv === 'production') {
    if (
      !jwtSecret ||
      jwtSecret.length < 32 ||
      WEAK_JWT_SECRETS.has(jwtSecret)
    ) {
      throw new Error(
        'JWT_SECRET must be a random string of at least 32 characters in production',
      );
    }

    if (config.get<boolean>('auth.devAnyAdmin', false)) {
      throw new Error('ADMIN_DEV_ANY must be false in production');
    }

    if (config.get<boolean>('wallet.testModeEnabled', false)) {
      throw new Error('WALLET_TEST_MODE must be false in production');
    }

    if (
      config.get<boolean>('auth.simpleLoginEnabled', false) &&
      !config.get<boolean>('auth.simpleLoginAdminOnly', false)
    ) {
      throw new Error(
        'AUTH_SIMPLE_LOGIN=true in production requires AUTH_SIMPLE_LOGIN_ADMIN_ONLY=true (or disable simple login and use SMS OTP)',
      );
    }

    const adminPhones = config.get<string[]>('auth.adminPhones', []);
    if (!adminPhones.length) {
      throw new Error('ADMIN_PHONES must list at least one admin phone in production');
    }

    const smsProvider = config.get<string>('sms.provider', 'melipayamak');
    const smsConfigured =
      smsProvider === 'kavenegar'
        ? Boolean(config.get<string>('sms.kavenegarApiKey'))
        : Boolean(
            config.get<string>('sms.melipayamakUsername') &&
              config.get<string>('sms.melipayamakPassword') &&
              config.get<string>('sms.melipayamakFrom'),
          );
    const otpEnabled = config.get<boolean>('auth.otpEnabled', false);
    const simpleAdmin = config.get<boolean>('auth.simpleLoginAdminOnly', false);

    if (otpEnabled && !smsConfigured && !simpleAdmin) {
      throw new Error(
        'Configure Mellipayamak (MELIPAYAMAK_*) or Kavenegar (KAVENEGAR_API_KEY) for OTP, or set AUTH_SIMPLE_LOGIN_ADMIN_ONLY=true',
      );
    }
  }
}
