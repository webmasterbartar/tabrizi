import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole, type User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { JwtPayload } from './strategies/jwt.strategy';
import {
  createHash,
  randomInt,
} from 'crypto';
import {
  generateRefreshToken,
  hashOpaqueToken,
  normalizeIranPhone,
  parseExpiresToMs,
} from './auth.utils';
import type { RequestOtpDto } from './dto/request-otp.dto';
import type { UpdateProfileDto } from './dto/update-profile.dto';
import type { VerifyOtpDto } from './dto/verify-otp.dto';
import type { LoginPhoneDto } from './dto/login-phone.dto';
import { SmsService } from '../sms/sms.service';

const OTP_MAX_ATTEMPTS = 5;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly sms: SmsService,
  ) {}

  /**
   * ورود با شماره موبایل بدون OTP (تا سایت آنلاین و SMS وصل نشده).
   * در production حتماً AUTH_SIMPLE_LOGIN را false کنید و بعداً OTP اضافه کنید.
   */
  async loginWithPhone(dto: LoginPhoneDto) {
    const enabled = this.config.get<boolean>('auth.simpleLoginEnabled', false);
    const adminOnly = this.config.get<boolean>(
      'auth.simpleLoginAdminOnly',
      false,
    );

    let phone: string;
    try {
      phone = normalizeIranPhone(dto.phone);
    } catch {
      throw new BadRequestException('شماره موبایل معتبر نیست');
    }

    const listed = this.normalizeAdminPhones();

    if (adminOnly) {
      if (!listed.includes(phone)) {
        throw new ForbiddenException(
          'ورود مستقیم فقط برای مدیران مجاز است. از OTP استفاده کنید.',
        );
      }
    } else if (!enabled) {
      throw new ForbiddenException(
        'ورود ساده غیرفعال است. از OTP استفاده کنید.',
      );
    }

    let user = await this.ensureUserWithWallet(phone);
    if (!user.isActive) {
      throw new UnauthorizedException('حساب کاربری غیرفعال است');
    }

    user = await this.syncAdminRole(user);
    return this.issueTokenPair(user);
  }

  /** اگر شماره در ADMIN_PHONES باشد (یا حالت dev)، نقش ADMIN اعمال می‌شود */
  async syncAdminRole(user: User): Promise<User> {
    if (user.role === UserRole.ADMIN || user.role === UserRole.SUPER_ADMIN) {
      return user;
    }

    if (this.config.get<boolean>('auth.devAnyAdmin', false)) {
      return this.prisma.user.update({
        where: { id: user.id },
        data: { role: UserRole.ADMIN },
      });
    }

    const listed = this.normalizeAdminPhones();
    if (listed.includes(user.phone)) {
      return this.prisma.user.update({
        where: { id: user.id },
        data: { role: UserRole.ADMIN },
      });
    }

    return user;
  }

  private normalizeAdminPhones(): string[] {
    const raw = this.config.get<string[]>('auth.adminPhones', []);
    const out: string[] = [];
    for (const p of raw) {
      try {
        out.push(normalizeIranPhone(p));
      } catch {
        /* نادیده */
      }
    }
    return out;
  }

  private async ensureUserWithWallet(phone: string): Promise<User> {
    const listed = this.normalizeAdminPhones();
    const shouldBeAdmin =
      this.config.get<boolean>('auth.devAnyAdmin', false) ||
      listed.includes(phone);

    return this.prisma.$transaction(async (tx) => {
      let u = await tx.user.findUnique({ where: { phone } });
      if (!u) {
        u = await tx.user.create({
          data: {
            phone,
            role: shouldBeAdmin ? UserRole.ADMIN : UserRole.USER,
          },
        });
        await tx.userPreference.create({ data: { userId: u.id } });
        await tx.wallet.create({ data: { userId: u.id } });
        return u;
      }

      if (
        shouldBeAdmin &&
        u.role === UserRole.USER
      ) {
        u = await tx.user.update({
          where: { id: u.id },
          data: { role: UserRole.ADMIN },
        });
      }

      return u;
    });
  }

  async refreshTokens(refreshToken: string) {
    const hash = hashOpaqueToken(refreshToken);
    const stored = await this.prisma.refreshToken.findFirst({
      where: {
        tokenHash: hash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    });

    if (!stored || !stored.user.isActive) {
      throw new UnauthorizedException('نشست نامعتبر است');
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const user = await this.syncAdminRole(stored.user);
    return this.issueTokenPair(user);
  }

  async requestOtp(dto: RequestOtpDto) {
    if (!this.config.get<boolean>('auth.otpEnabled', true)) {
      throw new ForbiddenException('ورود با OTP غیرفعال است.');
    }

    let phone: string;
    try {
      phone = normalizeIranPhone(dto.phone);
    } catch {
      throw new BadRequestException('شماره موبایل معتبر نیست');
    }

    const code = String(randomInt(10000, 99999));
    const codeHash = createHash('sha256').update(code, 'utf8').digest('hex');
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await this.prisma.otpCode.create({
      data: { phone, codeHash, expiresAt },
    });

    await this.sms.sendOtp(phone, code);

    const isDev = this.config.get<string>('nodeEnv') !== 'production';
    if (isDev) {
      console.log(`[Tabrizi OTP] ${phone} => ${code}`);
    }

    return {
      ok: true,
      message: isDev
        ? `کد تأیید (حالت توسعه): ${code}`
        : 'کد تأیید ارسال شد.',
      expiresInSeconds: 300,
      devCode: isDev ? code : undefined,
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    if (!this.config.get<boolean>('auth.otpEnabled', true)) {
      throw new ForbiddenException('ورود با OTP غیرفعال است.');
    }

    let phone: string;
    try {
      phone = normalizeIranPhone(dto.phone);
    } catch {
      throw new BadRequestException('شماره موبایل معتبر نیست');
    }

    const codeHash = createHash('sha256')
      .update(String(dto.code).trim(), 'utf8')
      .digest('hex');

    const pending = await this.prisma.otpCode.findFirst({
      where: {
        phone,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!pending) {
      throw new UnauthorizedException('کد تأیید منقضی شده است. دوباره درخواست دهید.');
    }

    if (pending.attempts >= OTP_MAX_ATTEMPTS) {
      await this.prisma.otpCode.update({
        where: { id: pending.id },
        data: { usedAt: new Date() },
      });
      throw new UnauthorizedException(
        'تعداد تلاش‌های مجاز تمام شد. دوباره درخواست کد دهید.',
      );
    }

    if (pending.codeHash !== codeHash) {
      const attempts = pending.attempts + 1;
      await this.prisma.otpCode.update({
        where: { id: pending.id },
        data: { attempts },
      });
      const remaining = OTP_MAX_ATTEMPTS - attempts;
      throw new UnauthorizedException(
        remaining > 0
          ? `کد تأیید نادرست است. ${remaining} تلاش باقی مانده.`
          : 'تعداد تلاش‌های مجاز تمام شد. دوباره درخواست کد دهید.',
      );
    }

    await this.prisma.otpCode.update({
      where: { id: pending.id },
      data: { usedAt: new Date() },
    });

    let user = await this.ensureUserWithWallet(phone);
    if (!user.isActive) {
      throw new UnauthorizedException('حساب کاربری غیرفعال است');
    }
    user = await this.syncAdminRole(user);
    return this.issueTokenPair(user);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        fullName: dto.fullName,
        username: dto.username,
        email: dto.email,
        nationalCode: dto.nationalCode,
      },
    });
    return this.safeUser(user);
  }

  async logout(refreshToken: string) {
    const hash = hashOpaqueToken(refreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { ok: true };
  }

  private async issueTokenPair(user: User) {
    const payload: JwtPayload = {
      sub: user.id,
      phone: user.phone,
      role: user.role,
    };

    const accessToken = await this.jwt.signAsync(payload);

    const plainRefresh = generateRefreshToken();
    const refreshHash = hashOpaqueToken(plainRefresh);
    const refreshMs = parseExpiresToMs(
      this.config.get<string>('jwt.refreshExpiresIn', '7d'),
    );
    const expiresAt = new Date(Date.now() + refreshMs);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: refreshHash,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken: plainRefresh,
      tokenType: 'Bearer' as const,
      expiresIn: parseExpiresToMs(
        this.config.get<string>('jwt.accessExpiresIn', '15m'),
      ),
      user: this.safeUser(user),
    };
  }

  safeUser(user: User) {
    return {
      id: user.id,
      phone: user.phone,
      fullName: user.fullName,
      username: user.username,
      email: user.email,
      role: user.role,
      kycLevel: user.kycLevel,
      createdAt: user.createdAt,
    };
  }
}
