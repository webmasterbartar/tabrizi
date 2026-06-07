import { Module } from '@nestjs/common';
import { RolesGuard } from '../common/guards/roles.guard';
import { FilesModule } from '../files/files.module';
import { IntegrationsModule } from '../integrations/integrations.module';
import { AdminAnnouncementsController } from './admin-announcements.controller';
import { PublicAnnouncementsController } from './public-announcements.controller';
import { AdminAnnouncementsService } from './admin-announcements.service';
import { AdminInstrumentsController } from './admin-instruments.controller';
import { AdminInstrumentsService } from './admin-instruments.service';
import { AdminPricesSyncController } from './admin-prices-sync.controller';
import { AdminDashboardController } from './admin-dashboard.controller';
import { AdminDashboardService } from './admin-dashboard.service';
import { AdminOperationsController } from './admin-operations.controller';
import { AdminOperationsService } from './admin-operations.service';
import { AdminOrdersController } from './admin-orders.controller';
import { AdminOrdersService } from './admin-orders.service';
import { AdminUsersController } from './admin-users.controller';
import { AdminUsersService } from './admin-users.service';

@Module({
  imports: [FilesModule, IntegrationsModule],
  controllers: [
    PublicAnnouncementsController,
    AdminDashboardController,
    AdminUsersController,
    AdminOrdersController,
    AdminOperationsController,
    AdminAnnouncementsController,
    AdminInstrumentsController,
    AdminPricesSyncController,
  ],
  providers: [
    RolesGuard,
    AdminDashboardService,
    AdminUsersService,
    AdminOrdersService,
    AdminOperationsService,
    AdminAnnouncementsService,
    AdminInstrumentsService,
  ],
})
export class AdminModule {}
