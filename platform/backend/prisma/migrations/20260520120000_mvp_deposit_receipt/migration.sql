-- AlterEnum
ALTER TYPE "FilePurpose" ADD VALUE IF NOT EXISTS 'DEPOSIT_RECEIPT';

-- AlterTable
ALTER TABLE "deposit_requests" ADD COLUMN IF NOT EXISTS "receipt_file_id" TEXT;
ALTER TABLE "deposit_requests" ADD COLUMN IF NOT EXISTS "platform_receiving_account_id" TEXT;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "deposit_requests" ADD CONSTRAINT "deposit_requests_receipt_file_id_fkey" FOREIGN KEY ("receipt_file_id") REFERENCES "file_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "deposit_requests" ADD CONSTRAINT "deposit_requests_platform_receiving_account_id_fkey" FOREIGN KEY ("platform_receiving_account_id") REFERENCES "platform_receiving_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
