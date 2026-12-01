-- AlterTable: cara pembayaran per kampanye (kampanye lama tetap per video)
ALTER TABLE `Campaign` ADD COLUMN `settlementMode` VARCHAR(191) NOT NULL DEFAULT 'PER_VIDEO';

-- AlterTable: periode, waktu baca, dan status tutup buku di snapshot
ALTER TABLE `ViewSnapshot` ADD COLUMN `observedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `periodKey` VARCHAR(7) NOT NULL DEFAULT '',
    ADD COLUMN `settlementStatus` VARCHAR(191) NOT NULL DEFAULT 'INSTANT',
    ADD COLUMN `settlementId` VARCHAR(191) NULL;

-- Backfill: data lama sudah masuk saldo (INSTANT). WIB = UTC+7 tanpa DST.
UPDATE `ViewSnapshot`
SET `observedAt` = `createdAt`,
    `periodKey` = DATE_FORMAT(DATE_ADD(`createdAt`, INTERVAL 7 HOUR), '%Y-%m');

ALTER TABLE `ViewSnapshot` ALTER COLUMN `periodKey` DROP DEFAULT;

-- CreateIndex
CREATE INDEX `ViewSnapshot_periodKey_settlementStatus_idx` ON `ViewSnapshot`(`periodKey`, `settlementStatus`);
CREATE INDEX `ViewSnapshot_observedAt_idx` ON `ViewSnapshot`(`observedAt`);
CREATE INDEX `ViewSnapshot_settlementId_idx` ON `ViewSnapshot`(`settlementId`);

-- CreateTable
CREATE TABLE `SettlementPeriod` (
    `periodKey` VARCHAR(7) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'OPEN',
    `closedAt` DATETIME(3) NULL,
    `closedById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`periodKey`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MonthlySettlement` (
    `id` VARCHAR(191) NOT NULL,
    `periodKey` VARCHAR(7) NOT NULL,
    `clipperId` VARCHAR(191) NOT NULL,
    `campaignCount` INTEGER NOT NULL,
    `submissionCount` INTEGER NOT NULL,
    `totalViews` INTEGER NOT NULL,
    `totalAmount` DECIMAL(18, 2) NOT NULL,
    `ledgerId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `MonthlySettlement_clipperId_periodKey_idx`(`clipperId`, `periodKey`),
    UNIQUE INDEX `MonthlySettlement_periodKey_clipperId_key`(`periodKey`, `clipperId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MonthlySettlementItem` (
    `id` VARCHAR(191) NOT NULL,
    `settlementId` VARCHAR(191) NOT NULL,
    `campaignId` VARCHAR(191) NOT NULL,
    `submissionCount` INTEGER NOT NULL,
    `views` INTEGER NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,

    INDEX `MonthlySettlementItem_campaignId_idx`(`campaignId`),
    UNIQUE INDEX `MonthlySettlementItem_settlementId_campaignId_key`(`settlementId`, `campaignId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ViewSnapshot` ADD CONSTRAINT `ViewSnapshot_settlementId_fkey` FOREIGN KEY (`settlementId`) REFERENCES `MonthlySettlement`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MonthlySettlement` ADD CONSTRAINT `MonthlySettlement_clipperId_fkey` FOREIGN KEY (`clipperId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MonthlySettlementItem` ADD CONSTRAINT `MonthlySettlementItem_settlementId_fkey` FOREIGN KEY (`settlementId`) REFERENCES `MonthlySettlement`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MonthlySettlementItem` ADD CONSTRAINT `MonthlySettlementItem_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
