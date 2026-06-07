const ORDER_STATUS: Record<string, string> = {
  DRAFT: 'پیش‌نویس',
  PENDING_REVIEW: 'در انتظار بررسی',
  AWAITING_RECEIPT: 'منتظر فیش',
  APPROVED: 'تأیید شده',
  SETTLED: 'تسویه شده',
  REJECTED: 'رد شده',
  CANCELLED: 'لغو شده',
};

const TRANSFER_STATUS: Record<string, string> = {
  PENDING: 'در انتظار',
  COMPLETED: 'تکمیل شده',
  CANCELLED: 'لغو شده',
  FAILED: 'ناموفق',
};

const BANK_STATUS: Record<string, string> = {
  PENDING: 'در انتظار تأیید',
  VERIFIED: 'تأیید شده',
  REJECTED: 'رد شده',
};

const FUNDING_STATUS: Record<string, string> = {
  PENDING: 'در انتظار',
  AWAITING_PAYMENT: 'منتظر پرداخت',
  CONFIRMED: 'تأیید شده',
  REJECTED: 'رد شده',
  CANCELLED: 'لغو شده',
};

const LEDGER_TYPE: Record<string, string> = {
  DEPOSIT: 'واریز',
  WITHDRAW: 'برداشت',
  BUY_GOLD: 'خرید طلا',
  SELL_GOLD: 'فروش طلا',
  CONVERT_RIAL_TO_GOLD: 'تبدیل ریال به طلا',
  CONVERT_GOLD_TO_RIAL: 'تبدیل طلا به ریال',
  TRANSFER_OUT: 'حواله خروجی',
  TRANSFER_IN: 'حواله ورودی',
  RESERVE_GOLD: 'رزرو طلا',
  RELEASE_RESERVE: 'آزادسازی رزرو',
  ADJUSTMENT: 'تعدیل',
  FEE: 'کارمزد',
};

export function labelOrderStatus(status: string): string {
  return ORDER_STATUS[status] ?? status;
}

export function labelTransferStatus(status: string): string {
  return TRANSFER_STATUS[status] ?? status;
}

export function labelBankStatus(status: string): string {
  return BANK_STATUS[status] ?? status;
}

export function labelFundingStatus(status: string): string {
  return FUNDING_STATUS[status] ?? status;
}

export function labelLedgerType(type: string): string {
  return LEDGER_TYPE[type] ?? type;
}

export function labelOrderSide(side: string): string {
  return side === 'BUY' ? 'خرید' : side === 'SELL' ? 'فروش' : side;
}
