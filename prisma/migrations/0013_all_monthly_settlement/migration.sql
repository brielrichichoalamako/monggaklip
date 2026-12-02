-- Nonaktifkan pembayaran per video: semua kampanye dibayar saat tutup buku.
-- Riwayat ViewSnapshot INSTANT dan WalletLedger yang sudah cair tidak diubah.
UPDATE `Campaign` SET `settlementMode` = 'MONTHLY' WHERE `settlementMode` <> 'MONTHLY';
ALTER TABLE `Campaign` ALTER COLUMN `settlementMode` SET DEFAULT 'MONTHLY';
