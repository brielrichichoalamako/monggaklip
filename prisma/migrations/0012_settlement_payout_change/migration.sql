-- CreateTable: jejak audit perubahan target tanggal transfer per periode
CREATE TABLE `SettlementPayoutChange` (
    `id` VARCHAR(191) NOT NULL,
    `periodKey` VARCHAR(7) NOT NULL,
    `fromDate` DATETIME(3) NOT NULL,
    `toDate` DATETIME(3) NOT NULL,
    `reason` TEXT NOT NULL,
    `changedById` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `SettlementPayoutChange_periodKey_idx`(`periodKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `SettlementPayoutChange` ADD CONSTRAINT `SettlementPayoutChange_changedById_fkey` FOREIGN KEY (`changedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
