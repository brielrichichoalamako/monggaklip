-- AlterTable
ALTER TABLE `User` ADD COLUMN `isPrimaryAdmin` BOOLEAN NOT NULL DEFAULT false;

-- Data awal: admin tertua otomatis menjadi admin utama.
UPDATE `User` SET `isPrimaryAdmin` = true WHERE `role` = 'ADMIN' ORDER BY `createdAt` ASC LIMIT 1;
