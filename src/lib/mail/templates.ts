import { APP_NAME } from "@/lib/constants";
import { getAppUrl } from "@/lib/env";

type Tone = "brand" | "success" | "danger" | "warning";

const TONE_STYLES: Record<Tone, { badgeBg: string; badgeText: string; badgeBorder: string; accent: string }> = {
  brand: { badgeBg: "#eff6ff", badgeText: "#1d4ed8", badgeBorder: "#bfdbfe", accent: "#2563eb" },
  success: { badgeBg: "#ecfdf5", badgeText: "#047857", badgeBorder: "#a7f3d0", accent: "#059669" },
  danger: { badgeBg: "#fef2f2", badgeText: "#b91c1c", badgeBorder: "#fecaca", accent: "#dc2626" },
  warning: { badgeBg: "#fffbeb", badgeText: "#b45309", badgeBorder: "#fde68a", accent: "#d97706" },
};

type DetailItem = { label: string; value: string; mono?: boolean };

type EmailLayoutOptions = {
  preheader: string;
  badge: string;
  tone: Tone;
  title: string;
  greeting: string;
  paragraphs: string[];
  details?: DetailItem[];
  cta: { label: string; url: string };
  footnote?: string;
};

/**
 * SSOT layout email transaksional Mongga Klip.
 * Memakai table layout + inline CSS agar konsisten di Gmail, Apple Mail, dan Outlook.
 */
function renderLayout(opts: EmailLayoutOptions): string {
  const tone = TONE_STYLES[opts.tone];
  const appUrl = getAppUrl();
  const safeAppName = escapeHtml(APP_NAME);
  const safeUrl = escapeAttr(opts.cta.url);

  const paragraphsHtml = opts.paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#334155;">${escapeHtml(p)}</p>`,
    )
    .join("");

  const detailsHtml =
    opts.details && opts.details.length > 0
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:20px 0 24px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">
          <tr>
            <td style="padding:16px 18px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                ${opts.details
                  .map(
                    (item, idx) => `<tr>
                      <td style="padding:${idx === 0 ? "0 0 8px" : "8px 0"};${idx > 0 ? "border-top:1px solid #e2e8f0;" : ""}font-size:12px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.04em;width:38%;vertical-align:top;">${escapeHtml(item.label)}</td>
                      <td style="padding:${idx === 0 ? "0 0 8px" : "8px 0"};${idx > 0 ? "border-top:1px solid #e2e8f0;" : ""}font-size:14px;font-weight:600;color:#0f172a;text-align:right;vertical-align:top;word-break:break-word;${item.mono ? "font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;" : ""}">${escapeHtml(item.value)}</td>
                    </tr>`,
                  )
                  .join("")}
              </table>
            </td>
          </tr>
        </table>`
      : "";

  const footnoteHtml = opts.footnote
    ? `<p style="margin:20px 0 0;font-size:13px;line-height:1.6;color:#64748b;">${escapeHtml(opts.footnote)}</p>`
    : "";

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="light" />
  <title>${escapeHtml(opts.title)} — ${safeAppName}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#0f172a;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(opts.preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:32px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;">
          <!-- Header Brand -->
          <tr>
            <td style="padding:0 4px 18px;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="width:34px;height:34px;border-radius:9px;background:linear-gradient(135deg,#3b82f6 0%,#1d4ed8 100%);background-color:#2563eb;text-align:center;vertical-align:middle;font-size:14px;font-weight:800;color:#ffffff;letter-spacing:-0.02em;">MK</td>
                  <td style="padding-left:10px;vertical-align:middle;">
                    <div style="font-size:16px;font-weight:700;color:#0f172a;line-height:1.2;">${safeAppName}</div>
                    <div style="font-size:11px;color:#64748b;line-height:1.2;">Platform Kampanye Klip</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Card -->
          <tr>
            <td style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 4px 16px rgba(15,23,42,0.05);">
              <div style="height:4px;background:linear-gradient(90deg,#3b82f6 0%,${tone.accent} 100%);background-color:${tone.accent};"></div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="padding:28px 28px 30px;">
                    <span style="display:inline-block;padding:4px 11px;border-radius:999px;background:${tone.badgeBg};border:1px solid ${tone.badgeBorder};color:${tone.badgeText};font-size:12px;font-weight:700;letter-spacing:0.02em;">${escapeHtml(opts.badge)}</span>

                    <h1 style="margin:14px 0 12px;font-size:22px;line-height:1.3;font-weight:700;color:#0f172a;letter-spacing:-0.01em;">${escapeHtml(opts.title)}</h1>

                    <p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#0f172a;font-weight:600;">${escapeHtml(opts.greeting)}</p>

                    ${paragraphsHtml}
                    ${detailsHtml}

                    <table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0 0;">
                      <tr>
                        <td style="border-radius:10px;background-color:#2563eb;">
                          <a href="${safeUrl}" style="display:inline-block;padding:13px 24px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;background:linear-gradient(135deg,#3b82f6 0%,#1d4ed8 100%);background-color:#2563eb;">${escapeHtml(opts.cta.label)} &rarr;</a>
                        </td>
                      </tr>
                    </table>

                    ${footnoteHtml}

                    <div style="margin:24px 0 0;padding:14px 16px;background:#f8fafc;border-radius:10px;border:1px solid #e2e8f0;">
                      <p style="margin:0 0 4px;font-size:12px;color:#64748b;">Jika tombol di atas tidak berfungsi, salin dan buka tautan berikut di browser Anda:</p>
                      <p style="margin:0;font-size:12px;color:#2563eb;word-break:break-all;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${escapeHtml(opts.cta.url)}</p>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 8px 4px;text-align:center;">
              <p style="margin:0 0 6px;font-size:12px;color:#64748b;">
                Email ini dikirim otomatis oleh <strong>${safeAppName}</strong>. Mohon tidak membalas email ini.
              </p>
              <p style="margin:0;font-size:12px;color:#94a3b8;">
                <a href="${escapeAttr(appUrl)}" style="color:#64748b;text-decoration:none;">Beranda</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeAttr(`${appUrl}/privacy`)}" style="color:#64748b;text-decoration:none;">Kebijakan Privasi</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeAttr(`${appUrl}/terms`)}" style="color:#64748b;text-decoration:none;">Syarat &amp; Ketentuan</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function verificationEmail(params: { name: string; url: string; hours: number }) {
  const subject = `Verifikasi email akun ${APP_NAME} Anda`;
  return {
    subject,
    html: renderLayout({
      preheader: `Selesaikan pendaftaran Anda di ${APP_NAME} dengan memverifikasi alamat email ini.`,
      badge: "Verifikasi Akun",
      tone: "brand",
      title: "Selamat datang di Mongga Klip!",
      greeting: `Halo ${params.name},`,
      paragraphs: [
        `Terima kasih telah mendaftar di ${APP_NAME}. Klik tombol di bawah ini untuk memverifikasi alamat email Anda dan mengaktifkan akun clipper.`,
      ],
      details: [
        { label: "Masa berlaku tautan", value: `${params.hours} jam` },
        { label: "Aksi berikutnya", value: "Aktifkan akun & lengkapi profil" },
      ],
      cta: { label: "Verifikasi Email Sekarang", url: params.url },
      footnote: "Jika Anda tidak merasa mendaftar di Mongga Klip, Anda dapat mengabaikan email ini dengan aman.",
    }),
    text: `Halo ${params.name},\n\nTerima kasih telah mendaftar di ${APP_NAME}. Verifikasi email Anda melalui tautan berikut (berlaku ${params.hours} jam):\n${params.url}\n\nJika Anda tidak merasa mendaftar, abaikan email ini.`,
  };
}

export function passwordResetEmail(params: { name: string; url: string; minutes: number }) {
  const subject = `Permintaan reset password ${APP_NAME}`;
  return {
    subject,
    html: renderLayout({
      preheader: `Tautan reset password ${APP_NAME} Anda berlaku selama ${params.minutes} menit.`,
      badge: "Keamanan Akun",
      tone: "warning",
      title: "Buat password baru Anda",
      greeting: `Halo ${params.name},`,
      paragraphs: [
        `Kami menerima permintaan untuk mengatur ulang password akun ${APP_NAME} Anda. Klik tombol di bawah untuk membuat password baru.`,
      ],
      details: [{ label: "Masa berlaku tautan", value: `${params.minutes} menit` }],
      cta: { label: "Reset Password", url: params.url },
      footnote: "Jika Anda tidak meminta reset password, abaikan email ini — password Anda tidak akan berubah.",
    }),
    text: `Halo ${params.name},\n\nKami menerima permintaan reset password akun ${APP_NAME} Anda. Buka tautan berikut dalam ${params.minutes} menit:\n${params.url}\n\nJika bukan Anda, abaikan email ini.`,
  };
}

export function submissionReviewedEmail(params: {
  name: string;
  campaignTitle: string;
  videoUrl: string;
  approved: boolean;
  reason?: string | null;
  url: string;
}) {
  if (params.approved) {
    return {
      subject: `Setoran disetujui: ${params.campaignTitle}`,
      html: renderLayout({
        preheader: `Video klip Anda untuk kampanye "${params.campaignTitle}" telah disetujui.`,
        badge: "Setoran Disetujui",
        tone: "success",
        title: "Setoran video Anda disetujui!",
        greeting: `Halo ${params.name},`,
        paragraphs: [
          `Kabar baik! Video klip yang Anda setor untuk kampanye "${params.campaignTitle}" telah lolos peninjauan admin.`,
          "Views video akan dipantau secara berkala dan pendapatan akan dihitung otomatis setelah melewati ambang minimum kampanye.",
        ],
        details: [
          { label: "Kampanye", value: params.campaignTitle },
          { label: "Status", value: "Disetujui" },
          { label: "Tautan video", value: params.videoUrl, mono: true },
        ],
        cta: { label: "Lihat Status Setoran", url: params.url },
      }),
      text: `Halo ${params.name},\n\nVideo Anda untuk kampanye "${params.campaignTitle}" sudah disetujui.\nVideo: ${params.videoUrl}\n\nLihat setoran: ${params.url}`,
    };
  }

  return {
    subject: `Setoran ditolak: ${params.campaignTitle}`,
    html: renderLayout({
      preheader: `Setoran klip Anda untuk "${params.campaignTitle}" belum dapat diterima.`,
      badge: "Perlu Perbaikan",
      tone: "danger",
      title: "Setoran video belum dapat diterima",
      greeting: `Halo ${params.name},`,
      paragraphs: [
        `Video yang Anda setor untuk kampanye "${params.campaignTitle}" belum memenuhi ketentuan peninjauan saat ini.`,
      ],
      details: [
        { label: "Kampanye", value: params.campaignTitle },
        { label: "Alasan", value: params.reason ?? "-" },
        { label: "Tautan video", value: params.videoUrl, mono: true },
      ],
      cta: { label: "Cek Detail Setoran", url: params.url },
      footnote: "Silakan tinjau kembali syarat kampanye sebelum menyetor klip berikutnya.",
    }),
    text: `Halo ${params.name},\n\nVideo Anda untuk kampanye "${params.campaignTitle}" belum bisa diterima.\nAlasan: ${params.reason ?? "-"}\nVideo: ${params.videoUrl}\n\nLihat setoran: ${params.url}`,
  };
}

export function socialAccountReviewedEmail(params: {
  name: string;
  platformLabel: string;
  username: string;
  verified: boolean;
  url: string;
}) {
  if (params.verified) {
    return {
      subject: `Akun ${params.platformLabel} @${params.username} terverifikasi`,
      html: renderLayout({
        preheader: `Akun ${params.platformLabel} @${params.username} siap digunakan untuk setor klip.`,
        badge: "Akun Terverifikasi",
        tone: "success",
        title: "Akun media sosial terverifikasi!",
        greeting: `Halo ${params.name},`,
        paragraphs: [
          `Akun ${params.platformLabel} Anda (@${params.username}) telah berhasil diverifikasi. Kode verifikasi di bio sudah boleh dihapus.`,
          "Sekarang Anda bisa langsung memilih kampanye aktif dan mulai menyetor klip dari akun ini.",
        ],
        details: [
          { label: "Platform", value: params.platformLabel },
          { label: "Username", value: `@${params.username}` },
          { label: "Status", value: "Terverifikasi" },
        ],
        cta: { label: "Jelajahi Kampanye Aktif", url: params.url },
      }),
      text: `Halo ${params.name},\n\nAkun ${params.platformLabel} @${params.username} sudah terverifikasi. Kode verifikasi boleh dihapus dari bio.\n\nLihat kampanye: ${params.url}`,
    };
  }

  return {
    subject: `Verifikasi akun ${params.platformLabel} @${params.username} ditolak`,
    html: renderLayout({
      preheader: `Verifikasi akun ${params.platformLabel} @${params.username} belum berhasil.`,
      badge: "Verifikasi Ditolak",
      tone: "danger",
      title: "Verifikasi akun belum berhasil",
      greeting: `Halo ${params.name},`,
      paragraphs: [
        `Akun ${params.platformLabel} @${params.username} belum dapat kami verifikasi. Pastikan kode verifikasi tertulis persis di bio profil publik Anda dan URL profil sudah benar, lalu ajukan ulang.`,
      ],
      details: [
        { label: "Platform", value: params.platformLabel },
        { label: "Username", value: `@${params.username}` },
      ],
      cta: { label: "Buka Pengaturan Akun", url: params.url },
    }),
    text: `Halo ${params.name},\n\nAkun ${params.platformLabel} @${params.username} belum bisa diverifikasi. Pastikan kode verifikasi ada di bio dan URL profil benar, lalu tambahkan ulang.\n\nPengaturan: ${params.url}`,
  };
}

export function payoutProcessedEmail(params: {
  name: string;
  amount: string;
  net: string;
  paid: boolean;
  notes?: string | null;
  url: string;
}) {
  if (params.paid) {
    return {
      subject: `Pencairan ${params.net} berhasil ditransfer`,
      html: renderLayout({
        preheader: `Dana bersih ${params.net} sudah kami transfer ke rekening terdaftar Anda.`,
        badge: "Transfer Berhasil",
        tone: "success",
        title: "Pencairan dana telah ditransfer!",
        greeting: `Halo ${params.name},`,
        paragraphs: [
          `Pencairan saldo Anda telah diproses dan ditransfer ke rekening bank yang terdaftar. Bukti transfer resmi tersedia di halaman Dompet Anda.`,
        ],
        details: [
          { label: "Nominal diajukan", value: params.amount },
          { label: "Nominal ditransfer", value: params.net },
          ...(params.notes ? [{ label: "Catatan admin", value: params.notes }] : []),
        ],
        cta: { label: "Lihat Bukti Transfer", url: params.url },
      }),
      text: `Halo ${params.name},\n\nPenarikan sebesar ${params.amount} sudah ditransfer (bersih ${params.net}).${params.notes ? `\nCatatan admin: ${params.notes}` : ""}\n\nLihat bukti transfer: ${params.url}`,
    };
  }

  return {
    subject: "Pencairan dana ditolak — saldo dikembalikan",
    html: renderLayout({
      preheader: `Permintaan pencairan ${params.amount} ditolak dan saldo telah dikembalikan ke dompet Anda.`,
      badge: "Pencairan Ditolak",
      tone: "danger",
      title: "Pencairan dana belum dapat diproses",
      greeting: `Halo ${params.name},`,
      paragraphs: [
        `Permintaan pencairan sebesar ${params.amount} ditolak dan seluruh saldo sudah otomatis dikembalikan ke dompet Mongga Klip Anda.`,
      ],
      details: [
        { label: "Nominal dikembalikan", value: params.amount },
        { label: "Alasan", value: params.notes ?? "-" },
      ],
      cta: { label: "Buka Dompet Saya", url: params.url },
    }),
    text: `Halo ${params.name},\n\nPenarikan sebesar ${params.amount} ditolak dan saldo sudah dikembalikan ke dompet Anda.\nAlasan: ${params.notes ?? "-"}\n\nBuka dompet: ${params.url}`,
  };
}

export function monthlySettlementEmail(params: {
  name: string;
  periodLabel: string;
  amount: string;
  campaignCount: number;
  url: string;
}) {
  return {
    subject: `Rekap pendapatan ${params.periodLabel} sudah masuk saldo`,
    html: renderLayout({
      preheader: `Pendapatan ${params.periodLabel} sebesar ${params.amount} dari ${params.campaignCount} kampanye telah masuk ke saldo Anda.`,
      badge: "Tutup Buku Bulanan",
      tone: "success",
      title: `Pendapatan ${params.periodLabel} sudah masuk!`,
      greeting: `Halo ${params.name},`,
      paragraphs: [
        `Tutup buku periode ${params.periodLabel} telah selesai. Pendapatan Anda sudah dikreditkan ke saldo Dompet Mongga Klip dan siap diproses sesuai jadwal pencairan.`,
      ],
      details: [
        { label: "Periode", value: params.periodLabel },
        { label: "Jumlah kampanye", value: `${params.campaignCount} kampanye` },
        { label: "Total pendapatan", value: params.amount },
      ],
      cta: { label: "Buka Dompet Saya", url: params.url },
    }),
    text: `Halo ${params.name},\n\nPendapatan bulanan Anda untuk ${params.periodLabel} sebesar ${params.amount} dari ${params.campaignCount} kampanye sudah masuk ke saldo.\n\nBuka dompet: ${params.url}`,
  };
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

function escapeAttr(value: string): string {
  return escapeHtml(value);
}
