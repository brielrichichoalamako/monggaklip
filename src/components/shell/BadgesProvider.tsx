"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

type Badges = Record<string, number>;

const BadgesContext = createContext<Badges>({});

/** Angka penanda sidebar saat ini. Dipakai Sidebar, menu HP, dan tab bawah. */
export function useBadges(): Badges {
  return useContext(BadgesContext);
}

const POLL_MS = 20_000;

/**
 * Menjaga penanda sidebar tetap segar tanpa refresh manual: cek ke server tiap 20 detik, saat tab dibuka
 * kembali, dan saat pindah halaman. Bila angkanya berubah, data halaman ikut disegarkan supaya daftar
 * (setoran, antrean, dan sebagainya) sama dengan penandanya.
 */
export function BadgesProvider({ variant, initial, children }: { variant: "admin" | "clipper"; initial: Badges; children: ReactNode }) {
  const role = variant === "admin" ? "ADMIN" : "CLIPPER";
  const router = useRouter();
  const pathname = usePathname();
  const initialKey = JSON.stringify(initial);
  const [badges, setBadges] = useState<Badges>(initial);
  const known = useRef(initialKey);
  const refreshing = useRef(false);

  // Render ulang dari server (setelah aksi atau refresh) menjadi acuan baru.
  useEffect(() => {
    known.current = initialKey;
    refreshing.current = false;
    setBadges(JSON.parse(initialKey) as Badges);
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
        const key = JSON.stringify(data.badges);
        if (key === known.current) return;
        known.current = key;
        setBadges(data.badges);
        if (refreshing.current) return;
        refreshing.current = true;
        router.refresh();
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
  }, [pathname, router, role]);

  return <BadgesContext.Provider value={badges}>{children}</BadgesContext.Provider>;
}
