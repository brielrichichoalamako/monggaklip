import "server-only";
import { getSecret } from "@/lib/integrationSecrets";

type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export class EmailNotConfiguredError extends Error {
  constructor() {
    super("Layanan email belum dikonfigurasi (BREVO_API_KEY kosong).");
    this.name = "EmailNotConfiguredError";
  }
}

/**
 * Kirim email transaksional lewat Brevo (API v3).
 * Di development tanpa API key, tautan dicetak ke console agar alur bisa diuji.
 * Di production, tanpa API key akan error (tidak diam-diam membuang email).
 */
export async function sendEmail(input: SendEmailInput): Promise<void> {
  const apiKey = await getSecret("BREVO_API_KEY");

  if (!apiKey) {
    if (process.env.NODE_ENV === "production") throw new EmailNotConfiguredError();
    console.info(`[email:dev] ke=${input.to} subjek="${input.subject}"\n${input.text}`);
    return;
  }

  const senderEmail = await getSecret("BREVO_SENDER_EMAIL");
  if (!senderEmail) throw new Error("Email pengirim Brevo belum diisi");

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: {
        email: senderEmail,
        name: (await getSecret("BREVO_SENDER_NAME")) ?? "Mongga Klip",
      },
      to: [{ email: input.to }],
      subject: input.subject,
      htmlContent: input.html,
      textContent: input.text,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    // Jangan log body penuh (bisa memuat data pengguna). Cukup status dan kode.
    const body = await res.text().catch(() => "");
    console.error(`[email] Brevo gagal status=${res.status}`, body.slice(0, 200));
    throw new Error("Gagal mengirim email. Coba lagi beberapa saat.");
  }
}
