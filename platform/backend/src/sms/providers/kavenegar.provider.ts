import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { SmsProvider } from '../sms-provider.interface';

@Injectable()
export class KavenegarSmsProvider implements SmsProvider {
  readonly name = 'kavenegar';
  private readonly logger = new Logger(KavenegarSmsProvider.name);

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(this.config.get<string>('sms.kavenegarApiKey'));
  }

  async sendOtp(phone: string, code: string): Promise<void> {
    const apiKey = this.config.get<string>('sms.kavenegarApiKey');
    const template = this.config.get<string>('sms.kavenegarOtpTemplate', 'verify');
    if (!apiKey) {
      throw new ServiceUnavailableException('Kavenegar API key is not configured');
    }

    const receptor = phone.replace(/^\+98/, '0');
    const params = new URLSearchParams({ receptor, token: code, template });
    const url = `https://api.kavenegar.com/v1/${apiKey}/verify/lookup.json?${params}`;

    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      this.logger.error(`Kavenegar HTTP ${res.status}: ${body.slice(0, 200)}`);
      throw new ServiceUnavailableException('ارسال پیامک ناموفق بود');
    }

    const json = (await res.json()) as { return?: { status?: number } };
    if (json.return?.status !== 200) {
      this.logger.error(`Kavenegar API error: ${JSON.stringify(json.return)}`);
      throw new ServiceUnavailableException('ارسال پیامک ناموفق بود');
    }
  }
}
