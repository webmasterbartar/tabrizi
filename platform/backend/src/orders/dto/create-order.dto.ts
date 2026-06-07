import { OrderPaymentMethod, OrderSide } from '@prisma/client';
import { IsEnum, IsOptional, IsString, Matches } from 'class-validator';

export class CreateOrderDto {
  @IsEnum(OrderSide)
  side!: OrderSide;

  @IsOptional()
  @IsString()
  instrumentSlug?: string;

  /** نام محصول در UI مثل «طلای ۱۸ عیار» */
  @IsOptional()
  @IsString()
  productNameFa?: string;

  @IsString()
  @Matches(/^\d+(\.\d{1,6})?$/, {
    message: 'مقدار باید عدد مثبت باشد',
  })
  quantity!: string;

  @IsOptional()
  @IsEnum(OrderPaymentMethod)
  paymentMethod?: OrderPaymentMethod;

  /** شناسه فایل فیش — از POST /files/receipt */
  @IsOptional()
  @IsString()
  receiptFileId?: string;
}
