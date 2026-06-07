import {
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  UnauthorizedException,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { User } from '@prisma/client';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { FilesService, type UploadedReceiptFile } from './files.service';

@Controller('files')
export class FilesController {
  constructor(private readonly files: FilesService) {}

  /** دانلود فقط با لینک امضاشده (HMAC) — مناسب img/PDF بدون هدر Authorization */
  @Public()
  @Get(':id/content')
  async download(
    @Param('id') id: string,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Res() res: Response,
  ) {
    if (!exp || !sig) {
      throw new UnauthorizedException('لینک فایل نامعتبر است');
    }

    const file = await this.files.getFileBySignedToken(id, exp, sig);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${file.originalName.replace(/"/g, '')}"`,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(file.buffer);
  }

  @Post('receipt')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  uploadReceipt(
    @CurrentUser() user: User,
    @UploadedFile() file: UploadedReceiptFile,
  ) {
    return this.files.saveOrderReceipt(user.id, file);
  }

  @Post('deposit-receipt')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  uploadDepositReceipt(
    @CurrentUser() user: User,
    @UploadedFile() file: UploadedReceiptFile,
  ) {
    return this.files.saveDepositReceipt(user.id, file);
  }
}
