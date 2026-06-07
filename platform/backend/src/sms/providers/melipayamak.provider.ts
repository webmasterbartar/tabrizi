import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { SmsProvider } from '../sms-provider.interface';

type MelipayamakResponse = {
  Value?: string;
  RetStatus?: number;
  StrRetStatus?: string;
};

@Injectable()
export class MelipayamakSmsProvider implements SmsProvider {
  readonly name = 'melipayamak';
  private readonly logger = new Logger(MelipayamakSmsProvider.name);

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    const { username, password, from } = this.credentials();
    return Boolean(username && password && from);
  }

  private credentials() {
    return {
      username: this.config.get<string>('sms.melipayamakUsername', ''),
      password: this.config.get<string>('sms.melipayamakPassword', ''),
      from: this.config.get<string>('sms.melipayamakFrom', ''),
      bodyId: this.config.get<string>('sms.melipayamakOtpBodyId', ''),
    };
  }

  async sendOtp(phone: string, code: string): Promise<void> {
    const { username, password, from, bodyId } = this.credentials();
    if (!username || !password || !from) {
      throw new ServiceUnavailableException('Mellipayamak credentials are not configured');
    }

    const to = phone.replace(/^\+98/, '0');

    if (bodyId) {
      await this.sendByPattern(username, password, to, bodyId, code);
      return;
    }

    await this.sendOtpSimple(username, password, from, to, code);
  }

  /** متد SendOtp — متن ثابت «کد تایید شما Code: {code}» */
  private async sendOtpSimple(
    username: string,
    password: string,
    from: string,
    to: string,
    code: string,
  ): Promise<void> {
    const body = new URLSearchParams({
      username,
      password,
      from,
      to,
      code,
    });

    const res = await fetch('https://rest.payamak-panel.com/api/SendSMS/SendOtp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      this.logger.error(`Mellipayamak SendOtp HTTP ${res.status}: ${text.slice(0, 200)}`);
      throw new ServiceUnavailableException('ارسال پیامک ناموفق بود');
    }

    const json = (await res.json()) as MelipayamakResponse;
    if (json.RetStatus !== 1) {
      this.logger.error(`Mellipayamak SendOtp error: ${JSON.stringify(json)}`);
      throw new ServiceUnavailableException('ارسال پیامک ناموفق بود');
    }
  }

  /** ارسال با الگوی تأییدشده در پنل — bodyId + متغیر {0} */
  private async sendByPattern(
    username: string,
    password: string,
    to: string,
    bodyId: string,
    code: string,
  ): Promise<void> {
    const body = new URLSearchParams({
      username,
      password,
      to,
      bodyId,
      text: code,
    });

    const res = await fetch(
      'https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      },
    );

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      this.logger.error(
        `Mellipayamak BaseServiceNumber HTTP ${res.status}: ${text.slice(0, 200)}`,
      );
      throw new ServiceUnavailableException('ارسال پیامک ناموفق بود');
    }

    const json = (await res.json()) as MelipayamakResponse;
    if (json.RetStatus !== 1) {
      this.logger.error(`Mellipayamak pattern error: ${JSON.stringify(json)}`);
      throw new ServiceUnavailableException('ارسال پیامک ناموفق بود');
    }
  }
}
