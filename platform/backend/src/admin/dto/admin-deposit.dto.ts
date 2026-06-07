import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class AdminDepositDto {
  @IsString()
  @Matches(/^\d+$/)
  amountRial!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string;
}
