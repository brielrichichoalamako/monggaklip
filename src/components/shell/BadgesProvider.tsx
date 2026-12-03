"use client";

import { createContext, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

type Badges = Record<string, number>;

const BadgesContext = createContext<Badges>({});

/** Angka penanda sidebar saat ini. Dipakai Sidebar, menu HP, dan tab bawah. */
export function useBadges(): Badges {
  return useContext(BadgesContext);
}

const POLL_MS = 20_000;

/**
 * Halaman daftar/ringkasan yang boleh menyegarkan data server saat angka penanda miliknya berubah.
 * Halaman form (buat/edit kampanye, pengaturan, konten landing, profil, setor klip, dompet, dll.)
 * sengaja tidak masuk daftar agar isian pengguna tidak pernah terganggu atau hilang.
 */
const REFRESH_ROUTES: Record<"admin" | "clipper", Record<string, readonly string[]>> = {
  admin: {
    "/admin": ["submissions", "socialAccounts", "payouts", "viewReadings", "settlements"],
    "/admin/submissions": ["submissions"],
    "/admin/views": ["viewReadings"],
    "/admin/social-accounts": ["socialAccounts"],
    "/admin/settlements": ["settlements"],
    "/admin/payouts": ["payouts"],
  },
  clipper: {
    "/dashboard": ["submissions", "wallet", "settings"],
    "/dashboard/submissions": ["submissions"],
  },
};

function diffChangedKeys(prev: Badges, next: Badges): string[] {
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
  const changed: string[] = [];
  for (const k of keys) {
    if ((prev[k] ?? 0) !== (next[k] ?? 0)) changed.push(k);
  }
  return changed;
}

/** Jangan panggil router.refresh() bila pengguna sedang mengetik, membuka dialog, atau punya form belum tersimpan. */
function isUserInteracting(): boolean {
  const active = document.activeElement;
  if (
    active instanceof HTMLInputElement ||
    active instanceof HTMLTextAreaElement ||
    active instanceof HTMLSelectElement ||
    (active instanceof HTMLElement && active.isContentEditable)
  ) {
    return true;
  }
  return Boolean(document.querySelector('[role="dialog"], [role="alertdialog"], [data-unsaved-form="true"]'));
}

/**
 * Menjaga penanda sidebar tetap segar tanpa refresh manual: cek ke server tiap 20 detik, saat tab dibuka
 * kembali, dan saat pindah halaman. Penanda sidebar selalu diperbarui secara lokal; data halaman hanya
 * disegarkan bila halaman aktif memang menampilkan antrean yang berubah dan pengguna tidak sedang mengisi form.
 */
export function BadgesProvider({ variant, initial, children }: { variant: "admin" | "clipper"; initial: Badges; children: ReactNode }) {
  const role = variant === "admin" ? "ADMIN" : "CLIPPER";
  const router = useRouter();
  const pathname = usePathname();
  const initialKey = JSON.stringify(initial);
  const [badges, setBadges] = useState<Badges>(initial);
  const [isRefreshing, startTransition] = useTransition();
  const known = useRef<Badges>(initial);
  const refreshingRef = useRef(false);

  useEffect(() => {
    refreshingRef.current = isRefreshing;
  }, [isRefreshing]);

  // Render ulang dari server (setelah aksi atau refresh) menjadi acuan baru.
  useEffect(() => {
    const parsed = JSON.parse(initialKey) as Badges;
    known.current = parsed;
    setBadges(parsed);
  }, [initialKey]);

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(`/api/nav-badges?role=${role}`, { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { badges?: Badges };
        if (!data.badges || cancelled) return;
        const changedKeys = diffChangedKeys(known.current, data.badges);
        if (changedKeys.length === 0) return;
        known.current = data.badges;
        setBadges(data.badges);

        const watchedKeys = REFRESH_ROUTES[variant][pathname];
        if (!watchedKeys || !changedKeys.some((k) => watchedKeys.includes(k))) return;
        if (refreshingRef.current || isUserInteracting()) return;
        refreshingRef.current = true;
        startTransition(() => {
          router.refresh();
        });
      } catch {
        // Jaringan putus sementara: coba lagi pada putaran berikutnya.
      }
    }

    void poll();
    const timer = window.setInterval(() => void poll(), POLL_MS);
    const onVisible = () => void poll();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [pathname, router, role, variant]);

  return <BadgesContext.Provider value={badges}>{children}</BadgesContext.Provider>;
}
