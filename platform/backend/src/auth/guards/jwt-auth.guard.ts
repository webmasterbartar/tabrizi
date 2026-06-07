import {
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  override canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      path?: string;
      url?: string;
    }>();
    const path =
      request.path ??
      (typeof request.url === 'string' ? request.url.split('?')[0] : '') ??
      '';

    /** فقط REST API زیر /api/v1 تحت احراز قرار می‌گیرد؛ /docs و صفحهٔ پیش‌نمایش و استاتیک مستثنا */
    if (!path.startsWith('/api/v1')) {
      return true;
    }

    return super.canActivate(context);
  }
}
