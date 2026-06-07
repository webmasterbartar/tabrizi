import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

@Catch(
  Prisma.PrismaClientKnownRequestError,
  Prisma.PrismaClientInitializationError,
  Prisma.PrismaClientRustPanicError,
)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(
    exception:
      | Prisma.PrismaClientKnownRequestError
      | Prisma.PrismaClientInitializationError
      | Prisma.PrismaClientRustPanicError,
    host: ArgumentsHost,
  ) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();

    this.logger.error(exception.message);

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message =
      'خطا در ارتباط با پایگاه داده. لطفاً چند لحظه بعد دوباره تلاش کنید.';

    const code =
      'code' in exception ? String(exception.code) : '';

    if (
      code === 'P1000' ||
      code === 'P1001' ||
      exception instanceof Prisma.PrismaClientInitializationError
    ) {
      message =
        'اتصال به PostgreSQL برقرار نیست. سرویس دیتابیس را روشن کنید و پسورد را در backend/.env (DATABASE_URL) بررسی کنید.';
    } else if (code === 'P1003' || code === 'P2021') {
      message =
        'دیتابیس tabrizi وجود ندارد. در پوشه backend دستور npm run prisma:migrate را اجرا کنید.';
    }

    res.status(status).json({
      statusCode: status,
      message,
      error: 'DatabaseError',
    });
  }
}
