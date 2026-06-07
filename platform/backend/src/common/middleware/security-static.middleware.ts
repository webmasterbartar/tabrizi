import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const BLOCKED_PREFIXES = [
  '/backend',
  '/.env',
  '/docker-compose',
  '/deploy',
  '/node_modules',
  '/prisma',
  '/uploads',
];

@Injectable()
export class SecurityStaticMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const path = (req.path || req.url || '').split('?')[0] ?? '';

    if (BLOCKED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) {
      res.status(404).end();
      return;
    }

    next();
  }
}
