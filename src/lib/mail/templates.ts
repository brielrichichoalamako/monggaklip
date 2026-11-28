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

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}
