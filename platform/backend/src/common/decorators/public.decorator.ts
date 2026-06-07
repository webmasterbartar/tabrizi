import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** مسیر بدون نیاز به Bearer JWT */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
