import { IsString, Length, MinLength } from 'class-validator';

export class VerifyOtpDto {
  @IsString()
  @MinLength(10)
  phone!: string;

  @IsString()
  @Length(4, 6)
  code!: string;
}
