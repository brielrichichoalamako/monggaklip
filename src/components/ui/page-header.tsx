import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div className="min-w-0">
        {eyebrow ? <div className="mb-1 text-tremor-label font-medium text-slate-500 sm:mb-1.5">{eyebrow}</div> : null}
        <h1 className="text-balance text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-500 sm:mt-1.5">{description}</p> : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2 max-sm:[&>*]:flex-1 max-sm:[&>a]:justify-center max-sm:[&>button]:justify-center">{actions}</div>
      ) : null}
    </div>
  );
}
