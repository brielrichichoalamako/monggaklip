import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, children, id }: { className?: string; children: ReactNode; id?: string }) {
  return (
    <div id={id} className={cn("rounded-2xl border border-slate-200/80 bg-white shadow-tremor-card", className)}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className,
  actionClassName,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  /** Mis. "max-sm:w-full" agar aksi (kotak cari) selebar kartu di HP. */
  actionClassName?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4", className)}>
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {description ? <p className="mt-0.5 text-tremor-label leading-relaxed text-slate-500">{description}</p> : null}
      </div>
      {action ? <div className={cn("flex shrink-0 items-center gap-2", actionClassName)}>{action}</div> : null}
    </div>
  );
}

export function CardBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("p-4 sm:p-5", className)}>{children}</div>;
}
