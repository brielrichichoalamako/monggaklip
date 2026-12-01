-- AlterTable
ALTER TABLE `User` ADD COLUMN `onboardingDoneAt` DATETIME(3) NULL;

-- Akun clipper yang sudah ada dianggap sudah melewati onboarding, supaya tidak diarahkan ulang.
UPDATE `User` SET `onboardingDoneAt` = `createdAt` WHERE `role` = 'CLIPPER';
