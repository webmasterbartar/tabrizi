/** قرارداد مشترک برای ارائه‌دهندگان پیامک (ملی‌پیامک، کاوه‌نگار، …) */
export interface SmsProvider {
  readonly name: string;
  isConfigured(): boolean;
  sendOtp(phone: string, code: string): Promise<void>;
}
