-- AlterTable: jadwal tutup buku & auto-payout di PlatformConfig
ALTER TABLE `PlatformConfig`
    ADD COLUMN `cutoffDayOfMonth` INTEGER NULL DEFAULT 20,
    ADD COLUMN `payoutDayOfMonth` INTEGER NOT NULL DEFAULT 25,
    ADD COLUMN `autoCutoffEnabled` BOOLEAN NOT NULL DEFAULT true;

-- AlterTable: anti-fraud void pada ViewSnapshot periode berjalan
ALTER TABLE `ViewSnapshot`
    ADD COLUMN `voidedAt` DATETIME(3) NULL,
    ADD COLUMN `voidReason` TEXT NULL;

-- AlterTable: histori timestamp cutoff & jadwal transfer pada SettlementPeriod
ALTER TABLE `SettlementPeriod`
    ADD COLUMN `cutoffAt` DATETIME(3) NULL,
    ADD COLUMN `payoutScheduledFor` DATETIME(3) NULL;

-- AlterTable: tautkan PayoutRequest ke periode tutup buku & rekap bulanan (rincian per kampanye)
ALTER TABLE `PayoutRequest`
    ADD COLUMN `periodKey` VARCHAR(7) NULL,
    ADD COLUMN `settlementId` VARCHAR(191) NULL,
    ADD COLUMN `source` VARCHAR(191) NOT NULL DEFAULT 'MANUAL_LEGACY';

ALTER TABLE `PayoutRequest` ALTER COLUMN `source` SET DEFAULT 'AUTO_CUTOFF';

-- CreateIndex
CREATE UNIQUE INDEX `PayoutRequest_settlementId_key` ON `PayoutRequest`(`settlementId`);
CREATE INDEX `PayoutRequest_periodKey_status_idx` ON `PayoutRequest`(`periodKey`, `status`);

-- AddForeignKey
ALTER TABLE `PayoutRequest` ADD CONSTRAINT `PayoutRequest_settlementId_fkey` FOREIGN KEY (`settlementId`) REFERENCES `MonthlySettlement`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
