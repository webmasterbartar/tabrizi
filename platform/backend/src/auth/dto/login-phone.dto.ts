import { IsNotEmpty, IsString, Matches } from 'class-validator';

/** ورود بدون OTP — فقط وقتی AUTH_SIMPLE_LOGIN=true (محیط لوکال / قبل از آنلاین) */
export class LoginPhoneDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^(\+?98|0)?9\d{9}$/, {
    message: 'شماره موبایل معتبر نیست',
  })
  phone!: string;
}
