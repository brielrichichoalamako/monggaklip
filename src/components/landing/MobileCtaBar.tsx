"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Bar ajakan daftar yang menempel di bawah layar HP. Muncul setelah pengunjung menggulir
 * melewati hero dan menghilang saat banner CTA akhir / footer sudah terlihat.
 */
export function MobileCtaBar({ primary, secondary }: { primary: string; secondary: string }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => {
      const y = window.scrollY;
      const nearBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 520;
      setVisible(y > 520 && !nearBottom);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div
      aria-hidden={!visible}
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-12px_rgb(15_23_42/0.18)] backdrop-blur transition-transform duration-300 md:hidden",
        visible ? "translate-y-0" : "pointer-events-none translate-y-full",
      )}
    >
      <div className="mx-auto flex max-w-md gap-2">
        <Link
          href="/login"
          tabIndex={visible ? 0 : -1}
          className="inline-flex h-12 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-900"
        >
          {secondary}
        </Link>
        <Link
          href="/register"
          tabIndex={visible ? 0 : -1}
          className="inline-flex h-12 flex-[1.4] items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-medium text-white shadow-lg shadow-blue-600/20"
        >
          {primary} <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
