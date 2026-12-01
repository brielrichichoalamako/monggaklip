-- CreateTable
CREATE TABLE `ViewReading` (
    `id` VARCHAR(191) NOT NULL,
    `submissionId` VARCHAR(191) NOT NULL,
    `latestViews` INTEGER NOT NULL,
    `previousViews` INTEGER NOT NULL,
    `deltaViews` INTEGER NOT NULL,
    `estimatedEarnings` DECIMAL(18, 2) NOT NULL,
    `cpmApplied` DECIMAL(18, 2) NOT NULL,
    `flags` VARCHAR(191) NOT NULL DEFAULT '',
    `recommendation` VARCHAR(191) NOT NULL,
    `source` VARCHAR(191) NOT NULL DEFAULT 'AUTO_SCRAPER',
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `reviewedById` VARCHAR(191) NULL,
    `reviewedAt` DATETIME(3) NULL,
    `reviewNote` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ViewReading_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `ViewReading_submissionId_status_idx`(`submissionId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ViewReading` ADD CONSTRAINT `ViewReading_submissionId_fkey` FOREIGN KEY (`submissionId`) REFERENCES `ClipSubmission`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
