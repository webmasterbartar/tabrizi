import { IsOptional, IsString, Matches } from 'class-validator';

export class SetPriceDto {
  @IsString()
  @Matches(/^\d+$/)
  buyPrice!: string;

  @IsString()
  @Matches(/^\d+$/)
  sellPrice!: string;

  @IsOptional()
  @IsString()
  @Matches(/^-?\d+(\.\d+)?$/)
  changePercent?: string;
}
