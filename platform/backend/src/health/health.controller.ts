import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Public } from '../common/decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';

@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  @Get()
  check() {
    return {
      status: 'ok',
      service: 'tabrizi-server',
      timestamp: new Date().toISOString(),
      integrations: {
        priceApi: Boolean(
          this.config.get<string>('integrations.price.apiUrl'),
        ),
        accountingApi: Boolean(
          this.config.get<string>('integrations.accounting.apiUrl'),
        ),
      },
    };
  }

  @Get('db')
  async checkDatabase() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException(
        'PostgreSQL در دسترس نیست. سرویس postgresql-x64-18 را از services.msc روشن کنید.',
      );
    }
    return {
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    };
  }
}
