import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { KavenegarSmsProvider } from './providers/kavenegar.provider';
import { MelipayamakSmsProvider } from './providers/melipayamak.provider';
import type { SmsProvider } from './sms-provider.interface';

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly melipayamak: MelipayamakSmsProvider,
    private readonly kavenegar: KavenegarSmsProvider,
  ) {}

  isConfigured(): boolean {
    return this.activeProvider().isConfigured();
  }

  activeProviderName(): string {
    return this.activeProvider().name;
  }

  async sendOtp(phone: string, code: string): Promise<void> {
    const provider = this.activeProvider();

    if (!provider.isConfigured()) {
      const isDev = this.config.get<string>('nodeEnv') !== 'production';
      if (isDev) {
        this.logger.log(`[OTP dev / ${provider.name}] ${phone} => ${code}`);
        return;
      }
      throw new ServiceUnavailableException(
        'سرویس پیامک پیکربندی نشده است. با پشتیبانی تماس بگیرید.',
      );
    }

    await provider.sendOtp(phone, code);
  }

  private activeProvider(): SmsProvider {
    const configured = this.config.get<string>('sms.provider', 'melipayamak');
    if (configured === 'kavenegar') {
      return this.kavenegar;
    }
    return this.melipayamak;
  }
}
