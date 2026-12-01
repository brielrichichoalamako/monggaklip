"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useAppTransition } from "@/components/ui/app-transition";

type Props = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

/** Link internal yang menampilkan indikator saat data halaman berikutnya masih diambil. */
export function PendingLink({ href, onClick, ...rest }: Props) {
  const nav = useAppTransition();
  return (
    <Link
      href={href}
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        const url = new URL(href, window.location.href);
        if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash === window.location.hash) return;
        e.preventDefault();
        nav.push(`${url.pathname}${url.search}${url.hash}`);
      }}
    />
  );
}
