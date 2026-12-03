-- AlterTable
ALTER TABLE `Campaign`
  MODIFY `youtubeSourceUrl` TEXT NULL,
  ADD COLUMN `appUrl` TEXT NULL;
