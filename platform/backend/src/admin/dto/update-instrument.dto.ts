import { InstrumentCategory, InstrumentUnit } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateInstrumentDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameFa?: string;

  @IsOptional()
  @IsEnum(InstrumentCategory)
  category?: InstrumentCategory;

  @IsOptional()
  @IsEnum(InstrumentUnit)
  unit?: InstrumentUnit;

  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
