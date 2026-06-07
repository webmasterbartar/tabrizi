export type UserRole = 'USER' | 'ADMIN' | 'SUPER_ADMIN';

export type User = {
  id: string;
  phone: string;
  fullName: string | null;
  username: string | null;
  email: string | null;
  role: UserRole;
  kycLevel: number;
  createdAt: string;
};

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: User;
};

export type WalletSummary = {
  balanceRial: string;
  balanceGoldGrams: string;
  sellableGoldGrams: string;
  reservedGoldGrams: string;
  estimatedTotalRial: string;
  goldBuyPricePerGram?: string;
  updatedAt: string;
};

export type LedgerEntry = {
  id: string;
  type: string;
  status: string;
  amountRial: string | null;
  amountGoldGrams: string | null;
  description: string | null;
  createdAt: string;
  postedAt: string | null;
};

export type BankAccount = {
  id: string;
  bankName: string;
  iban: string;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED';
  verifiedAt: string | null;
  createdAt: string;
};

export type ReceivingAccount = {
  id: string;
  bankName: string;
  ownerName: string;
  cardNumber: string | null;
  accountNo: string | null;
  iban: string;
};

export type DepositRequest = {
  id: string;
  trackingCode: string | null;
  status: string;
  method: string;
  amountRial: string;
  receivingAccount: ReceivingAccount | null;
  createdAt: string;
};

export type Order = {
  id: string;
  trackingCode: string;
  side: 'BUY' | 'SELL';
  status: string;
  uiStatus: string;
  instrument: { id: string; slug: string; nameFa: string };
  quantity: string;
  unitPriceLocked: string;
  totalRial: string;
  paymentMethod: string;
  createdAt: string;
  updatedAt: string;
};

export type GoldTransfer = {
  id: string;
  trackingCode: string;
  status: string;
  amountGrams: string;
  feeGrams: string;
  role: 'sender' | 'recipient';
  recipientPhone: string;
  recipientFullName: string;
  note: string | null;
  instrument: string | null;
  createdAt: string;
};

export type PriceInstrument = {
  id: string;
  slug: string;
  nameFa: string;
  category: string;
  unit: string;
  isActive: boolean;
  displayOrder: number;
  price: {
    buy: string;
    sell: string;
    changePercent: string | null;
    updatedAt: string;
  } | null;
};

export type Announcement = {
  id: string;
  title: string;
  body: string;
  priority: number;
  createdAt: string;
};

export type UploadedFile = {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
};
