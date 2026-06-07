import { IsString, Matches } from 'class-validator';

export class TestWithdrawDto {
  @IsString()
  @Matches(/^\d+$/, { message: 'مبلغ باید عدد صحیح ریال باشد' })
  amountRial!: string;
}
