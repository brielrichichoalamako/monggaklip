import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * Tabel responsif. Di layar >= md tampil sebagai tabel biasa; di HP setiap baris
 * berubah jadi kartu bertumpuk (label di kiri, nilai di kanan), tanpa scroll horizontal.
 * Beri `label` pada <Td> agar nama kolom muncul di kartu HP. <Td> tanpa label tampil penuh
 * (cocok untuk kolom utama atau tombol aksi).
 */
export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("md:overflow-x-auto", className)}>
      <table className="w-full border-collapse text-left text-tremor-default max-md:block md:min-w-[640px]">{children}</table>
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return (
    <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-medium text-slate-500 max-md:hidden">
      {children}
    </thead>
  );
}

export function TBody({ children }: { children: ReactNode }) {
  return <tbody className="divide-y divide-slate-100 max-md:block">{children}</tbody>;
}

export function Th({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return <th scope="col" className={cn("whitespace-nowrap px-4 py-3 font-medium", className)} {...props} />;
}

export function Td({ className, label, children, ...props }: TdHTMLAttributes<HTMLTableCellElement> & { label?: string }) {
  if (label) {
    return (
      <td
        className={cn(
          "px-4 py-3.5 align-middle text-slate-700",
          "max-md:flex max-md:items-start max-md:justify-between max-md:gap-4 max-md:px-0 max-md:py-1.5",
          className,
        )}
        {...props}
      >
        <span className="shrink-0 pt-0.5 text-tremor-label font-normal text-slate-500 md:hidden">{label}</span>
        <div className="max-md:min-w-0 max-md:flex-1 max-md:text-right md:contents">{children}</div>
      </td>
    );
  }
  return (
    <td
      className={cn("px-4 py-3.5 align-middle text-slate-700", "max-md:block max-md:px-0 max-md:py-1.5 max-md:text-left", className)}
      {...props}
    >
      {children}
    </td>
  );
}

export function Tr({ children, className }: { children: ReactNode; className?: string }) {
  return <tr className={cn("transition-colors hover:bg-slate-50/70 max-md:block max-md:px-4 max-md:py-3", className)}>{children}</tr>;
}
