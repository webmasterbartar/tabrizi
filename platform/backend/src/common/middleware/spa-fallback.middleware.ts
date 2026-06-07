import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { existsSync } from 'fs';
import { join } from 'path';

/** SPA fallback — مسیرهای React بدون پسوند → index.html */
@Injectable()
export class SpaFallbackMiddleware implements NestMiddleware {
  private readonly indexPath = join(process.cwd(), 'public', 'index.html');

  use(req: Request, res: Response, next: NextFunction) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }

    const path = (req.originalUrl || req.url || req.path || '').split('?')[0] ?? '';
    if (
      path.startsWith('/api/v1') ||
      path.startsWith('/api/') ||
      path.includes('.')
    ) {
      next();
      return;
    }

    if (!existsSync(this.indexPath)) {
      next();
      return;
    }

    res.sendFile(this.indexPath);
  }
}
