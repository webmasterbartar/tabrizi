import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { User } from '@prisma/client';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdminUsersService } from './admin-users.service';
import { AdminCreateUserDto } from './dto/create-user.dto';
import { AdminDepositDto } from './dto/admin-deposit.dto';
import { AdminUpdateUserDto } from './dto/update-user.dto';

@Controller('admin/users')
@UseGuards(RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  @Get()
  list(@Query('search') search?: string, @Query('limit') limit?: string) {
    const n = limit ? parseInt(limit, 10) : 50;
    return this.users.list(search, Number.isFinite(n) ? n : 50);
  }

  @Post()
  create(@CurrentUser() actor: User, @Body() dto: AdminCreateUserDto) {
    return this.users.create(actor, dto);
  }

  @Get(':id')
  one(@Param('id') id: string) {
    return this.users.getOne(id);
  }

  @Patch(':id')
  update(
    @CurrentUser() actor: User,
    @Param('id') id: string,
    @Body() dto: AdminUpdateUserDto,
  ) {
    return this.users.update(actor, id, dto);
  }

  @Post(':id/wallet/deposit')
  deposit(@Param('id') id: string, @Body() dto: AdminDepositDto) {
    return this.users.deposit(id, dto);
  }
}
