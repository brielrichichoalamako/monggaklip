"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { TopLoader } from "@/components/ui/skeleton";

type TransitionApi = {
  pending: boolean;
  push: (href: string) => void;
  replace: (href: string) => void;
  refresh: () => void;
};

const AppTransitionContext = createContext<TransitionApi | null>(null);

function isNavigableAnchor(event: MouseEvent): HTMLAnchorElement | null {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const anchor = (event.target as Element | null)?.closest("a");
  if (!(anchor instanceof HTMLAnchorElement)) return null;
  if (anchor.target && anchor.target !== "_self") return null;
  if (anchor.hasAttribute("download")) return null;
  const href = anchor.getAttribute("href");
  if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return null;
  try {
    const url = new URL(href, window.location.href);
    if (url.origin !== window.location.origin) return null;
    if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash === window.location.hash) return null;
  } catch {
    return null;
  }
  return anchor;
}

/** Matikan indikator setelah URL (pathname maupun query) yang sedang dirender benar-benar berganti. */
function NavigationReset({ reset }: { reset: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const seen = useRef<string | null>(null);
  useEffect(() => {
    const key = search ? `${pathname}?${search}` : pathname;
    if (seen.current === null) {
      seen.current = key;
      return;
    }
    if (seen.current === key) return;
    seen.current = key;
    reset();
  }, [pathname, search, reset]);
  return null;
}

export function AppTransition({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [clicked, setClicked] = useState(false);
  const [transitionPending, startTransition] = useTransition();
  const sawTransition = useRef(false);
  const reset = useCallback(() => setClicked(false), []);

  useEffect(() => {
    if (transitionPending) {
      sawTransition.current = true;
      return;
    }
    if (!sawTransition.current) return;
    sawTransition.current = false;
    setClicked(false);
  }, [transitionPending]);

  useEffect(() => {
    if (!clicked) return;
    const timer = window.setTimeout(() => setClicked(false), 12000);
    return () => window.clearTimeout(timer);
  }, [clicked]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (!isNavigableAnchor(event)) return;
      setClicked(true);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  const value = useMemo<TransitionApi>(
    () => ({
      pending: clicked || transitionPending,
      push: (href) => {
        setClicked(true);
        startTransition(() => router.push(href));
      },
      replace: (href) => {
        setClicked(true);
        startTransition(() => router.replace(href));
      },
      refresh: () => {
        setClicked(true);
        startTransition(() => router.refresh());
      },
    }),
    [clicked, transitionPending, router],
  );

  return (
    <AppTransitionContext.Provider value={value}>
      <Suspense fallback={null}>
        <NavigationReset reset={reset} />
      </Suspense>
      {children}
      {clicked || transitionPending ? <TopLoader /> : null}
    </AppTransitionContext.Provider>
  );
}

/** Navigasi/refresh yang menunggu data server. Fallback lokal jika provider belum ada. */
export function useAppTransition(): TransitionApi {
  const ctx = useContext(AppTransitionContext);
  const router = useRouter();
  const [localPending, startTransition] = useTransition();
  const fallback = useMemo<TransitionApi>(
    () => ({
      pending: localPending,
      push: (href) => startTransition(() => router.push(href)),
      replace: (href) => startTransition(() => router.replace(href)),
      refresh: () => startTransition(() => router.refresh()),
    }),
    [localPending, router],
  );
  return ctx ?? fallback;
}
