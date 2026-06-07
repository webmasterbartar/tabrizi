import { InstrumentCategory, InstrumentUnit } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateInstrumentDto {
  @IsString()
  @MaxLength(80)
  @Matches(/^[a-z0-9-]+$/)
  slug!: string;

  @IsString()
  @MaxLength(120)
  nameFa!: string;

  @IsEnum(InstrumentCategory)
  category!: InstrumentCategory;

  @IsEnum(InstrumentUnit)
  unit!: InstrumentUnit;

  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  buyPrice?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  sellPrice?: string;
}
