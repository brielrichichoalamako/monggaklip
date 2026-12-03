# Mongga Klip — Panduan Operasional Full Hostinger (SSOT)

Aplikasi berjalan penuh di **Hostinger Business Web Hosting** (`klip.monggadreams.com`):
- **Aplikasi**: Next.js 14 (Node.js 22 via Hostinger Web App / LiteSpeed `lsnode`)
- **Database**: MySQL Hostinger (`127.0.0.1:3306`, database `u668276582_monggaklip`)
- **Penyimpanan Media**: Disk persisten di luar folder deploy (`/home/u668276582/monggaklip-media`)
- **Penjadwalan (Cron)**: Hostinger Cron Jobs membaca `AUTH_URL` & `CRON_SECRET` dari `.env` Hostinger (SSOT)

## 1. Environment Variables (SSOT di hPanel)

Atur seluruh variabel di **hPanel → Website → `klip.monggadreams.com` → Deployments → Environment Variables**:

| Key | Nilai Produksi | Catatan |
| --- | --- | --- |
| `DATABASE_URL` | `mysql://u668276582_monggaklip:<PASS>@127.0.0.1:3306/u668276582_monggaklip?connection_limit=10&pool_timeout=20` | Pakai `127.0.0.1` (lokal server) + `connection_limit=10` agar aman dari batas koneksi MySQL Hostinger. |
| `AUTH_URL` | `https://klip.monggadreams.com` | Domain produksi utama. |
| `AUTH_TRUST_HOST` | `true` | Wajib di belakang reverse proxy LiteSpeed Hostinger. |
| `AUTH_SECRET` | `<32+ byte random base64>` | Dipakai Auth.js JWT & enkripsi `PlatformConfig.integrationSecrets`. |
| `AUTH_GOOGLE_ID` | `<Google OAuth Client ID>` | Pastikan Redirect URI `https://klip.monggadreams.com/api/auth/callback/google` terdaftar di Google Cloud Console. |
| `AUTH_GOOGLE_SECRET` | `<Google OAuth Client Secret>` | — |
| `MEDIA_ROOT` | `/home/u668276582/monggaklip-media` | **WAJIB** di luar `hbuilds/` agar file upload tidak hilang saat redeploy. |
| `MEDIA_MAX_UPLOAD_BYTES` | `2097152` | 2 MB. |
| `CRON_SECRET` | `<64 hex random>` | SSOT untuk endpoint `/api/cron/*`. |
| `BREVO_API_KEY` | `<Brevo API key>` | Email transaksional (verifikasi & reset password). |
| `BREVO_SENDER_EMAIL` | `no-reply@monggadreams.com` | — |
| `BREVO_SENDER_NAME` | `Mongga Klip` | — |
| `APIFY_TOKEN` | `<Apify token>` | Dapat ditimpa dari dashboard Admin → Pengaturan. |
| `SKIP_EMAIL_VERIFICATION` | *(kosong)* | Jangan diisi `true` di produksi. |
| `NEXT_PUBLIC_APP_NAME` | `Mongga Klip` | — |
| `APP_TIMEZONE` | `Asia/Jakarta` | — |

## 2. Alur Deploy & Migrasi Database Otomatis

Setiap push ke branch `main` (`brielrichichoalamako/monggaklip`) menjalankan `npm run build`:
1. `prisma generate`
2. `node scripts/prisma-migrate-safe.mjs` → otomatis menjalankan `prisma migrate deploy` (idempoten) ke MySQL Hostinger
3. `next build`

## 3. Hostinger Cron Jobs (SSOT, Tanpa Duplikasi Secret)

Konfigurasi di **hPanel → `klip.monggadreams.com` → Tingkat lanjut → Cron Job**:

- **Sync Views** (setiap hari jam 03:00 WIB / `0 20 * * *` UTC, atau tiap 12 jam `0 */12 * * *`):
  ```bash
  /opt/alt/alt-nodejs22/root/bin/node --env-file=/home/u668276582/domains/klip.monggadreams.com/hbuilds/config/.env /home/u668276582/domains/klip.monggadreams.com/hbuilds/last-source/scripts/run-cron.mjs sync-views
  ```
- **Monthly Cutoff** (setiap hari jam 00:05 WIB / `5 17 * * *` UTC):
  ```bash
  /opt/alt/alt-nodejs22/root/bin/node --env-file=/home/u668276582/domains/klip.monggadreams.com/hbuilds/config/.env /home/u668276582/domains/klip.monggadreams.com/hbuilds/last-source/scripts/run-cron.mjs monthly-cutoff
  ```

## 4. Verifikasi Pasca-Deploy

- Healthcheck: `GET https://klip.monggadreams.com/api/health` → `200 { "ok": true, "checks": { "db": "ok", "media": "ok" } }`
- Landing page: `https://klip.monggadreams.com/` memuat metrik & kampanye langsung dari MySQL Hostinger.
