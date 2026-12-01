import { APP_NAME } from "@/lib/constants";

function layout(title: string, body: string, cta: { label: string; url: string }): string {
  return `<!doctype html><html lang="id"><body style="margin:0;background:#f8fafc;font-family:Arial,sans-serif;color:#0f172a">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px"><tr><td align="center">
    <table role="presentation" width="560" cellspacing="0" cellpadding="0" style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:32px">
      <tr><td><p style="margin:0 0 8px;font-size:14px;color:#64748b">${APP_NAME}</p>
        <h1 style="margin:0 0 16px;font-size:20px">${title}</h1>
        <p style="margin:0 0 24px;font-size:14px;line-height:1.6">${body}</p>
        <a href="${cta.url}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:14px">${cta.label}</a>
        <p style="margin:24px 0 0;font-size:12px;color:#64748b;line-height:1.5">Jika tombol tidak berfungsi, salin tautan ini ke browser:<br>${cta.url}</p>
      </td></tr>
    </table>
  </td></tr></table></body></html>`;
}

export function verificationEmail(params: { name: string; url: string; hours: number }) {
  const subject = `Verifikasi email ${APP_NAME}`;
  const body = `Halo ${escapeHtml(params.name)}, klik tombol di bawah untuk memverifikasi email Anda. Tautan berlaku ${params.hours} jam.`;
  return {
    subject,
    html: layout("Verifikasi email Anda", body, { label: "Verifikasi email", url: params.url }),
    text: `Halo ${params.name}, verifikasi email Anda di ${params.url} (berlaku ${params.hours} jam). Jika Anda tidak mendaftar, abaikan email ini.`,
  };
}

export function passwordResetEmail(params: { name: string; url: string; minutes: number }) {
  const subject = `Reset password ${APP_NAME}`;
  const body = `Halo ${escapeHtml(params.name)}, kami menerima permintaan reset password. Tautan berlaku ${params.minutes} menit. Jika bukan Anda, abaikan email ini.`;
  return {
    subject,
    html: layout("Reset password", body, { label: "Buat password baru", url: params.url }),
    text: `Halo ${params.name}, reset password Anda di ${params.url} (berlaku ${params.minutes} menit). Jika bukan Anda, abaikan email ini.`,
  };
}

type Notice = { subject: string; title: string; lines: string[]; cta: { label: string; url: string } };

function notice({ subject, title, lines, cta }: Notice) {
  const body = lines.map(escapeHtml).join("<br><br>");
  return {
    subject,
    html: layout(escapeHtml(title), body, cta),
    text: `${lines.join("\n\n")}\n\n${cta.label}: ${cta.url}`,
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
  return params.approved
    ? notice({
        subject: `Setoran disetujui: ${params.campaignTitle}`,
        title: "Setoran video Anda disetujui",
        lines: [
          `Halo ${params.name}, video Anda untuk kampanye "${params.campaignTitle}" sudah disetujui.`,
          `Views akan dipantau otomatis dan pendapatan masuk ke saldo setelah melewati ambang minimum. Video: ${params.videoUrl}`,
        ],
        cta: { label: "Lihat setoran", url: params.url },
      })
    : notice({
        subject: `Setoran ditolak: ${params.campaignTitle}`,
        title: "Setoran video Anda ditolak",
        lines: [
          `Halo ${params.name}, video Anda untuk kampanye "${params.campaignTitle}" belum bisa kami terima.`,
          `Alasan: ${params.reason ?? "-"}`,
          `Video: ${params.videoUrl}`,
        ],
        cta: { label: "Lihat setoran", url: params.url },
      });
}

export function socialAccountReviewedEmail(params: {
  name: string;
  platformLabel: string;
  username: string;
  verified: boolean;
  url: string;
}) {
  return params.verified
    ? notice({
        subject: `Akun ${params.platformLabel} terverifikasi`,
        title: "Akun sosial media terverifikasi",
        lines: [
          `Halo ${params.name}, akun ${params.platformLabel} @${params.username} sudah terverifikasi.`,
          "Kode verifikasi boleh dihapus dari bio. Sekarang Anda bisa menyetor video dari akun ini.",
        ],
        cta: { label: "Lihat kampanye", url: params.url },
      })
    : notice({
        subject: `Verifikasi akun ${params.platformLabel} ditolak`,
        title: "Verifikasi akun ditolak",
        lines: [
          `Halo ${params.name}, akun ${params.platformLabel} @${params.username} belum bisa diverifikasi.`,
          "Pastikan kode verifikasi tertulis di bio akun dan URL profil benar, lalu tambahkan ulang akun tersebut.",
        ],
        cta: { label: "Buka pengaturan", url: params.url },
      });
}

export function payoutProcessedEmail(params: {
  name: string;
  amount: string;
  net: string;
  paid: boolean;
  notes?: string | null;
  url: string;
}) {
  return params.paid
    ? notice({
        subject: `Penarikan ${params.net} sudah ditransfer`,
        title: "Penarikan dana berhasil",
        lines: [
          `Halo ${params.name}, penarikan Anda sebesar ${params.amount} sudah kami transfer (bersih ${params.net}).`,
          "Bukti transfer bisa dilihat di halaman Dompet.",
          ...(params.notes ? [`Catatan admin: ${params.notes}`] : []),
        ],
        cta: { label: "Lihat bukti transfer", url: params.url },
      })
    : notice({
        subject: "Penarikan dana ditolak",
        title: "Penarikan dana ditolak",
        lines: [
          `Halo ${params.name}, penarikan sebesar ${params.amount} ditolak dan saldo sudah dikembalikan ke dompet Anda.`,
          `Alasan: ${params.notes ?? "-"}`,
        ],
        cta: { label: "Buka dompet", url: params.url },
      });
}

export function monthlySettlementEmail(params: {
  name: string;
  periodLabel: string;
  amount: string;
  campaignCount: number;
  url: string;
}) {
  return notice({
    subject: `Pendapatan ${params.periodLabel} sudah masuk saldo`,
    title: `Pendapatan ${params.periodLabel} sudah masuk saldo`,
    lines: [
      `Halo ${params.name}, pendapatan bulanan Anda untuk ${params.periodLabel} sebesar ${params.amount} dari ${params.campaignCount} kampanye sudah masuk ke saldo.`,
      "Anda bisa menarik saldo kapan saja dari halaman Dompet.",
    ],
    cta: { label: "Buka dompet", url: params.url },
  });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}
