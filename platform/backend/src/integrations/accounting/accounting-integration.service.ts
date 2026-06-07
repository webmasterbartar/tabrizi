import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * کلاینت API سیستم حسابداری شرکت — برای همگام‌سازی پروژه‌ها / دفتر / گزارش‌ها.
 * جزئیات endpointها بعد از دریافت مستندات همان سیستم پر می‌شود.
 */
@Injectable()
export class AccountingIntegrationService {
  private readonly logger = new Logger(AccountingIntegrationService.name);

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(this.config.get<string>('integrations.accounting.apiUrl'));
  }

  private baseUrl(): string {
    const url = this.config.get<string>('integrations.accounting.apiUrl');
    if (!url) {
      throw new Error('ACCOUNTING_API_URL تنظیم نشده است');
    }
    return url.replace(/\/$/, '');
  }

  private authHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    const key = this.config.get<string>('integrations.accounting.apiKey');
    if (key) {
      headers.Authorization = `Bearer ${key}`;
    }
    return headers;
  }

  /** لیست پروژه‌ها از سیستم حسابداری — مسیر دقیق بعداً جایگزین می‌شود */
  async listProjects(): Promise<unknown> {
    if (!this.isConfigured()) {
      this.logger.debug('Accounting API پیکربندی نشده — listProjects رد شد');
      return { items: [] };
    }

    const path =
      this.config.get<string>('integrations.accounting.projectsPath') ??
      '/projects';
    const res = await fetch(`${this.baseUrl()}${path}`, {
      headers: this.authHeaders(),
    });
    if (!res.ok) {
      throw new Error(`Accounting API HTTP ${res.status}`);
    }
    return res.json();
  }
}
