import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
import { validateConfig } from './config/validate-config';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  validateConfig(config);

  app.setGlobalPrefix('api/v1');
  app.use(
    helmet({
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    }),
  );
  app.use(compression());
  app.use(cookieParser());

  const nodeEnv = config.get<string>('nodeEnv', 'development');
  const corsFromEnv = config.get<string>('corsOrigin');
  const allowedOrigins = new Set<string>();
  if (nodeEnv !== 'production') {
    allowedOrigins.add('http://127.0.0.1:5500');
    allowedOrigins.add('http://localhost:5500');
    allowedOrigins.add('http://127.0.0.1:3000');
    allowedOrigins.add('http://localhost:3000');
    allowedOrigins.add('http://127.0.0.1:5173');
    allowedOrigins.add('http://localhost:5173');
  }
  if (corsFromEnv) allowedOrigins.add(corsFromEnv);

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, nodeEnv !== 'production');
        return;
      }
      if (allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new PrismaExceptionFilter());

  const port = config.get<number>('port', 3000);
  await app.listen(port);

  console.log(`React:   http://localhost:${port}/`);
  console.log(`Legacy:  http://localhost:${port}/admin.html`);
  console.log(`سلامت:  http://localhost:${port}/api/v1/health`);
}

bootstrap();
