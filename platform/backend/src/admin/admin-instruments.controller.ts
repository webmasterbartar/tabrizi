import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdminInstrumentsService } from './admin-instruments.service';
import { CreateInstrumentDto } from './dto/create-instrument.dto';
import { SetPriceDto } from './dto/set-price.dto';
import { UpdateInstrumentDto } from './dto/update-instrument.dto';

@Controller('admin/instruments')
@UseGuards(RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
export class AdminInstrumentsController {
  constructor(private readonly instruments: AdminInstrumentsService) {}

  @Get()
  list() {
    return this.instruments.list();
  }

  @Post()
  create(@Body() dto: CreateInstrumentDto) {
    return this.instruments.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateInstrumentDto) {
    return this.instruments.update(id, dto);
  }

  @Post(':id/price')
  setPrice(@Param('id') id: string, @Body() dto: SetPriceDto) {
    return this.instruments.setPrice(id, dto);
  }
}
