"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import * as RadixDialog from "@radix-ui/react-dialog";
import { signOut } from "next-auth/react";
import {
  BadgeCheck,
  Eye,
  Film,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  PanelsTopLeft,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/ui/brand";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { BrandView } from "@/lib/siteContent/schema";

export type ShellVariant = "admin" | "clipper";

type NavItem = { href: string; label: string; icon: LucideIcon; badgeKey?: string; exact?: boolean };
type NavGroup = { title?: string; items: NavItem[] };

const NAV: Record<ShellVariant, NavGroup[]> = {
  admin: [
    { items: [{ href: "/admin", label: "Ringkasan", icon: LayoutDashboard, exact: true }] },
    {
      title: "Operasional",
      items: [
        { href: "/admin/campaigns", label: "Kampanye", icon: Megaphone },
        { href: "/admin/submissions", label: "Review setoran", icon: Film, badgeKey: "submissions" },
        { href: "/admin/views", label: "Verifikasi views", icon: Eye, badgeKey: "viewReadings" },
        { href: "/admin/social-accounts", label: "Akun sosmed", icon: BadgeCheck, badgeKey: "socialAccounts" },
        { href: "/admin/payouts", label: "Pencairan", icon: Wallet, badgeKey: "payouts" },
      ],
    },
    {
      title: "Kelola",
      items: [
        { href: "/admin/clippers", label: "Clipper", icon: Users },
        { href: "/admin/admins", label: "Admin", icon: ShieldCheck },
        { href: "/admin/landing", label: "Konten landing", icon: PanelsTopLeft },
        { href: "/admin/settings", label: "Pengaturan", icon: Settings },
      ],
    },
  ],
  clipper: [
    {
      items: [
        { href: "/dashboard", label: "Ringkasan", icon: LayoutDashboard, exact: true },
        { href: "/dashboard/campaigns", label: "Kampanye", icon: Megaphone },
        { href: "/dashboard/submissions", label: "Setoran saya", icon: Film },
        { href: "/dashboard/wallet", label: "Dompet", icon: Wallet },
        { href: "/dashboard/settings", label: "Pengaturan", icon: Settings, badgeKey: "settings" },
      ],
    },
  ],
};

type ShellUser = { name: string; email: string; roleLabel: string };

function isActive(pathname: string, item: NavItem) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function NavList({ variant, badges, onNavigate }: { variant: ShellVariant; badges: Record<string, number>; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-1 flex-col gap-5 px-3" aria-label="Navigasi utama">
      {NAV[variant].map((group, i) => (
        <div key={group.title ?? i}>
          {group.title ? <p className="mb-1.5 px-2.5 text-[11px] font-medium text-slate-400">{group.title}</p> : null}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = isActive(pathname, item);
              const count = item.badgeKey ? (badges[item.badgeKey] ?? 0) : 0;
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex items-center gap-2.5 rounded-xl px-2.5 py-3 text-sm font-medium transition-colors lg:py-2",
                      active
                        ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/90"
                        : "text-slate-600 hover:bg-white/80 hover:text-slate-900",
                    )}
                  >
                    <Icon className={cn("h-4 w-4 shrink-0", active ? "text-blue-600" : "text-slate-400 group-hover:text-slate-500")} aria-hidden />
                    <span className="flex-1 truncate">{item.label}</span>
                    {count > 0 ? (
                      <span className="tabular min-w-5 rounded-full bg-amber-500 px-1.5 py-0.5 text-center text-[10px] font-semibold leading-none text-white">
                        {count > 99 ? "99+" : count}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function UserFooter({ user }: { user: ShellUser }) {
  const [leaving, setLeaving] = useState(false);
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <div className="p-3">
      <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200/80">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
            {initials || "U"}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          disabled={leaving}
          onClick={() => {
            setLeaving(true);
            void signOut({ callbackUrl: "/login" }).catch(() => setLeaving(false));
          }}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-2 py-1.5 text-sm font-medium lg:min-h-0 lg:text-xs text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60"
          aria-busy={leaving || undefined}
        >
          {leaving ? <Skeleton className="h-3.5 w-3.5 rounded-full" /> : <LogOut className="h-3.5 w-3.5" />}
          {leaving ? "Keluar..." : "Keluar"}
        </button>
      </div>
    </div>
  );
}

export function Sidebar({ variant, user, badges, brand }: { variant: ShellVariant; user: ShellUser; badges: Record<string, number>; brand: BrandView }) {
  const home = variant === "admin" ? "/admin" : "/dashboard";
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 bg-[#f7f8fa] lg:flex">
      <div className="flex h-16 items-center justify-between px-5">
        <Logo href={home} brand={brand} />
        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200">
          {user.roleLabel}
        </span>
      </div>
      <div className="flex flex-1 flex-col overflow-y-auto py-4">
        <NavList variant={variant} badges={badges} />
      </div>
      <UserFooter user={user} />
    </aside>
  );
}

export function MobileNav({ variant, user, badges, brand }: { variant: ShellVariant; user: ShellUser; badges: Record<string, number>; brand: BrandView }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  const home = variant === "admin" ? "/admin" : "/dashboard";
  const totalBadges = Object.values(badges).reduce((a, b) => a + b, 0);
  const isAdmin = variant === "admin";
  const initials =
    user.name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "U";
  // Judul halaman aktif (untuk top bar admin): kecocokan href terpanjang.
  const activeLabel = NAV[variant]
    .flatMap((g) => g.items)
    .filter((i) => isActive(pathname, i))
    .sort((a, b) => b.href.length - a.href.length)[0]?.label;

  return (
    <div className="pt-safe sticky top-0 z-30 border-b border-slate-200/80 bg-[#f4f6f8]/90 backdrop-blur lg:hidden">
      <div className="flex h-14 items-center justify-between gap-2 px-3 sm:px-4">
      {isAdmin ? (
        <div className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 truncate text-base font-semibold tracking-tight text-slate-900">{activeLabel ?? "Admin"}</span>
          <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200">
            {user.roleLabel}
          </span>
        </div>
      ) : (
        <Logo href={home} brand={brand} />
      )}
      <RadixDialog.Root open={open} onOpenChange={setOpen}>
        {isAdmin ? (
          <RadixDialog.Trigger
            className="relative flex h-11 w-11 items-center justify-center rounded-tremor-small text-slate-600 hover:bg-slate-100"
            aria-label="Buka menu"
          >
            <Menu className="h-5 w-5" />
            {totalBadges > 0 ? <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-amber-500" aria-hidden /> : null}
          </RadixDialog.Trigger>
        ) : (
          <RadixDialog.Trigger
            className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white"
            aria-label="Buka menu akun"
          >
            {initials}
          </RadixDialog.Trigger>
        )}
        <RadixDialog.Portal>
          <RadixDialog.Overlay className="fixed inset-0 z-40 bg-slate-900/40" />
          <RadixDialog.Content
            className={cn(
              "fixed inset-y-0 z-50 flex w-72 max-w-[85vw] flex-col bg-[#f7f8fa] shadow-xl focus:outline-none",
              isAdmin ? "left-0" : "right-0",
            )}
          >
            <RadixDialog.Title className="sr-only">Menu navigasi</RadixDialog.Title>
            <RadixDialog.Description className="sr-only">Pilih halaman</RadixDialog.Description>
            <div className="flex h-14 items-center justify-between px-4">
              <div className="flex items-center gap-2">
                <Logo href={home} brand={brand} />
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200">
                  {user.roleLabel}
                </span>
              </div>
              <RadixDialog.Close className="flex h-11 w-11 items-center justify-center rounded-tremor-small text-slate-500 hover:bg-slate-100" aria-label="Tutup menu">
                <X className="h-5 w-5" />
              </RadixDialog.Close>
            </div>
            <div className="flex flex-1 flex-col overflow-y-auto py-4">
              <NavList variant={variant} badges={badges} onNavigate={() => setOpen(false)} />
            </div>
            <div className="pb-safe">
              <UserFooter user={user} />
            </div>
          </RadixDialog.Content>
        </RadixDialog.Portal>
      </RadixDialog.Root>
      </div>
    </div>
  );
}

/** Tab bar bawah ala aplikasi untuk clipper di HP/tablet (< lg). */
export function BottomNav({ variant, badges }: { variant: ShellVariant; badges: Record<string, number> }) {
  const pathname = usePathname();
  const items = NAV[variant].flatMap((g) => g.items);
  return (
    <nav
      aria-label="Navigasi bawah"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const active = isActive(pathname, item);
          const count = item.badgeKey ? (badges[item.badgeKey] ?? 0) : 0;
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-16 flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors",
                  active ? "text-blue-600" : "text-slate-500 active:bg-slate-50",
                )}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" aria-hidden />
                  {count > 0 ? (
                    <span className="tabular absolute -right-2 -top-1.5 min-w-4 rounded-full bg-amber-500 px-1 py-0.5 text-center text-[9px] font-semibold leading-none text-white">
                      {count > 9 ? "9+" : count}
                    </span>
                  ) : null}
                </span>
                <span className="max-w-full truncate px-0.5">{item.label}</span>
                {active ? <span className="absolute inset-x-5 top-0 h-0.5 rounded-b-full bg-blue-600" aria-hidden /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
