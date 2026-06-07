import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { PlatformModule } from '../platform/platform.module';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [FilesModule, PlatformModule],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
