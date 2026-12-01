import { socialAccountVerifySchema } from "@/lib/validations/social-account";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { reviewSocialAccount } from "@/services/socialAccounts";
import { notifySocialAccountReviewed } from "@/services/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = socialAccountVerifySchema.omit({ socialAccountId: true });

export async function POST(request: Request, { params }: { params: Promise<{ accountId: string }> }) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-social", max: 300, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const { accountId } = await params;
  const parsed = await parseBody(request, bodySchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const account = await reviewSocialAccount(accountId, parsed.data.decision);
    const verified = parsed.data.decision === "VERIFIED";
    await notifySocialAccountReviewed({
      user: account.user,
      platform: account.platform,
      username: account.username,
      verified,
    });
    return jsonOk({ ok: true, message: verified ? "Akun diverifikasi" : "Akun ditolak" });
  } catch (err) {
    return jsonFromError(err, "admin/social-accounts/verify", "Gagal menyimpan verifikasi");
  }
}
