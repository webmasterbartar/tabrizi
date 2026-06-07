import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class WalletTestModeGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(_context: ExecutionContext): boolean {
    if (!this.config.get<boolean>('wallet.testModeEnabled', false)) {
      throw new ForbiddenException('این endpoint در production غیرفعال است');
    }
    return true;
  }
}
