import { Global, Module } from '@nestjs/common';
import { KavenegarSmsProvider } from './providers/kavenegar.provider';
import { MelipayamakSmsProvider } from './providers/melipayamak.provider';
import { SmsService } from './sms.service';

@Global()
@Module({
  providers: [MelipayamakSmsProvider, KavenegarSmsProvider, SmsService],
  exports: [SmsService],
})
export class SmsModule {}
