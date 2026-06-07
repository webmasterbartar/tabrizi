import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { join } from 'path';
import { AdminModule } from './admin/admin.module';
import { FilesModule } from './files/files.module';
import { AuthModule } from './auth/auth.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { OrdersModule } from './orders/orders.module';
import { PricesModule } from './prices/prices.module';
import { PlatformModule } from './platform/platform.module';
import { TransfersModule } from './transfers/transfers.module';
import { WalletModule } from './wallet/wallet.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import configuration from './config/configuration';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { SecurityStaticMiddleware } from './common/middleware/security-static.middleware';
import { SpaFallbackMiddleware } from './common/middleware/spa-fallback.middleware';
import { SmsModule } from './sms/sms.module';

/** مسیرهای API نباید به index.html استاتیک fallback شوند */
const STATIC_API_EXCLUDE = ['/api/{*path}'];
/** غیرفعال کردن catch-all پیش‌فرض {*any} که GET /api/v1/* را به index.html می‌فرستاد */
const DISABLED_SPA_RENDER = '/__tabrizi_spa_disabled__';

@Module({
  imports: [
    ServeStaticModule.forRoot(
      {
        rootPath: join(process.cwd(), 'public'),
        useGlobalPrefix: false,
        exclude: STATIC_API_EXCLUDE,
        renderPath: DISABLED_SPA_RENDER,
        serveStaticOptions: {
          index: 'index.html',
          fallthrough: true,
        },
      },
      {
        rootPath: join(process.cwd(), '..'),
        useGlobalPrefix: false,
        exclude: STATIC_API_EXCLUDE,
        renderPath: DISABLED_SPA_RENDER,
        serveStaticOptions: {
          fallthrough: true,
          dotfiles: 'deny',
          index: false,
        },
      },
    ),
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 100,
      },
    ]),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    SmsModule,
    PrismaModule,
    AuthModule,
    IntegrationsModule,
    WalletModule,
    PlatformModule,
    PricesModule,
    OrdersModule,
    FilesModule,
    TransfersModule,
    AdminModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(SecurityStaticMiddleware).forRoutes('*');
    consumer.apply(SpaFallbackMiddleware).forRoutes('*');
  }
}
