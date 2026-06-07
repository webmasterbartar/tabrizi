import { IsString, Matches } from 'class-validator';

export class TestConvertRialToGoldDto {
  @IsString()
  @Matches(/^\d+$/, { message: 'مبلغ باید عدد صحیح ریال باشد' })
  amountRial!: string;
}
