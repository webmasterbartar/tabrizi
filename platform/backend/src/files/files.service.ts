import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FilePurpose, UserRole } from '@prisma/client';
import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { readFile } from 'fs/promises';
import { mkdir, writeFile } from 'fs/promises';
import { join, extname } from 'path';
import { PrismaService } from '../prisma/prisma.service';

export type UploadedReceiptFile = {
  buffer: Buffer;
  mimetype: string;
  size: number;
  originalname: string;
};

const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const SIGNED_URL_TTL_SEC = 3600;

@Injectable()
export class FilesService {
  private readonly uploadsRoot = join(process.cwd(), 'uploads');

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  createSignedUrl(fileId: string, ttlSec = SIGNED_URL_TTL_SEC): string {
    const exp = Math.floor(Date.now() / 1000) + ttlSec;
    const sig = this.sign(fileId, exp);
    return `/api/v1/files/${fileId}/content?exp=${exp}&sig=${sig}`;
  }

  verifySignedAccess(fileId: string, expRaw: string, sig: string): boolean {
    const exp = parseInt(expRaw, 10);
    if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
      return false;
    }
    const expected = this.sign(fileId, exp);
    try {
      const a = Buffer.from(sig, 'hex');
      const b = Buffer.from(expected, 'hex');
      return a.length === b.length && timingSafeEqual(a, b);
    } catch {
      return false;
    }
  }

  private sign(fileId: string, exp: number): string {
    const secret = this.config.getOrThrow<string>('jwt.secret');
    return createHmac('sha256', secret).update(`${fileId}:${exp}`).digest('hex');
  }

  async saveDepositReceipt(
    userId: string,
    file: UploadedReceiptFile,
  ): Promise<{ id: string; storageKey: string; url: string }> {
    return this.saveReceipt(userId, file, FilePurpose.DEPOSIT_RECEIPT, 'deposits');
  }

  async saveOrderReceipt(
    userId: string,
    file: UploadedReceiptFile,
  ): Promise<{ id: string; storageKey: string; url: string }> {
    return this.saveReceipt(userId, file, FilePurpose.ORDER_RECEIPT, 'receipts');
  }

  private async saveReceipt(
    userId: string,
    file: UploadedReceiptFile,
    purpose: FilePurpose,
    folder: string,
  ): Promise<{ id: string; storageKey: string; url: string }> {
    if (!file || !file.buffer?.length) {
      throw new BadRequestException('فایل ارسال نشده است');
    }
    if (!ALLOWED_MIME.has(file.mimetype)) {
      throw new BadRequestException('فقط تصویر (JPG, PNG, WebP) یا PDF مجاز است');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new BadRequestException('حداکثر حجم فایل ۵ مگابایت است');
    }

    const ext = this.safeExt(file.originalname, file.mimetype);
    const storageKey = `${folder}/${userId}/${randomUUID()}${ext}`;
    const fullPath = join(this.uploadsRoot, storageKey);
    await mkdir(join(this.uploadsRoot, folder, userId), {
      recursive: true,
    });
    await writeFile(fullPath, file.buffer);

    const asset = await this.prisma.fileAsset.create({
      data: {
        userId,
        purpose,
        storageKey,
        mimeType: file.mimetype,
        originalName: file.originalname.slice(0, 200),
        byteSize: file.size,
      },
    });

    return {
      id: asset.id,
      storageKey,
      url: this.createSignedUrl(asset.id),
    };
  }

  async getFileForDownload(
    userId: string,
    role: UserRole,
    fileId: string,
  ): Promise<{ buffer: Buffer; mimeType: string; originalName: string }> {
    const asset = await this.assertReceiptAsset(fileId);

    const isAdmin =
      role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN;
    if (asset.userId !== userId && !isAdmin) {
      throw new ForbiddenException('دسترسی به این فایل مجاز نیست');
    }

    return this.readAsset(asset);
  }

  async getFileBySignedToken(
    fileId: string,
    exp: string,
    sig: string,
  ): Promise<{ buffer: Buffer; mimeType: string; originalName: string }> {
    if (!this.verifySignedAccess(fileId, exp, sig)) {
      throw new UnauthorizedException('لینک فایل نامعتبر یا منقضی شده است');
    }
    const asset = await this.assertReceiptAsset(fileId);
    return this.readAsset(asset);
  }

  private async assertReceiptAsset(fileId: string) {
    const asset = await this.prisma.fileAsset.findUnique({
      where: { id: fileId },
    });
    if (
      !asset ||
      (asset.purpose !== FilePurpose.ORDER_RECEIPT &&
        asset.purpose !== FilePurpose.DEPOSIT_RECEIPT)
    ) {
      throw new NotFoundException('فایل یافت نشد');
    }
    return asset;
  }

  private async readAsset(asset: {
    storageKey: string;
    mimeType: string;
    originalName: string;
  }) {
    const fullPath = join(this.uploadsRoot, asset.storageKey);
    const buffer = await readFile(fullPath);
    return {
      buffer,
      mimeType: asset.mimeType,
      originalName: asset.originalName,
    };
  }

  async assertReceiptOwnedByUser(userId: string, fileId: string) {
    const asset = await this.prisma.fileAsset.findUnique({
      where: { id: fileId },
    });
    if (
      !asset ||
      (asset.purpose !== FilePurpose.ORDER_RECEIPT &&
        asset.purpose !== FilePurpose.DEPOSIT_RECEIPT)
    ) {
      throw new NotFoundException('فیش یافت نشد');
    }
    if (asset.userId !== userId) {
      throw new BadRequestException('دسترسی به این فیش مجاز نیست');
    }
    return asset;
  }

  private safeExt(originalName: string, mime: string): string {
    const fromName = extname(originalName || '').toLowerCase();
    if (['.jpg', '.jpeg', '.png', '.webp', '.pdf'].includes(fromName)) {
      return fromName === '.jpg' ? '.jpeg' : fromName;
    }
    if (mime === 'image/jpeg') return '.jpeg';
    if (mime === 'image/png') return '.png';
    if (mime === 'image/webp') return '.webp';
    if (mime === 'application/pdf') return '.pdf';
    return '.bin';
  }
}
