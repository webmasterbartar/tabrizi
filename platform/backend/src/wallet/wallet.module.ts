import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { PlatformModule } from '../platform/platform.module';
import { PricesModule } from '../prices/prices.module';
import { WalletController } from './wallet.controller';
import { WalletFundingService } from './wallet-funding.service';
import { WalletTestModeGuard } from './guards/wallet-test-mode.guard';
import { WalletService } from './wallet.service';

@Module({
  imports: [FilesModule, PlatformModule, PricesModule],
  controllers: [WalletController],
  providers: [WalletService, WalletFundingService, WalletTestModeGuard],
  exports: [WalletService, WalletFundingService],
})
export class WalletModule {}
