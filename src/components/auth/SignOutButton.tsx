"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { authLinkClass } from "@/components/auth/authKit";

/** Tautan keluar bergaya auth. Dipakai di halaman yang tidak punya sidebar. */
export function SignOutButton() {
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending || undefined}
      className={`${authLinkClass} disabled:opacity-60`}
      onClick={() => {
        setPending(true);
        void signOut({ callbackUrl: "/login" }).catch(() => setPending(false));
      }}
    >
      {pending ? "Keluar..." : "Keluar dari akun"}
    </button>
  );
}
