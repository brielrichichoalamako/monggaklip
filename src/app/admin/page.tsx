import { requireRole } from "@/lib/auth/session";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { APP_NAME, ROLE_LABELS } from "@/lib/constants";

export const metadata = { title: "Admin" };

// Placeholder: Executive Analytics dibangun di Step 6.
export default async function AdminPage() {
  const user = await requireRole("ADMIN");

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500">{APP_NAME} · Admin</p>
          <h1 className="text-tremor-title font-semibold">Halo, {user.name}</h1>
          <p className="text-xs text-slate-400">{ROLE_LABELS[user.role]} · {user.email}</p>
        </div>
        <SignOutButton />
      </header>
      <section className="mt-10 rounded-tremor-default border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
        Konsol admin sedang disiapkan.
      </section>
    </main>
  );
}
