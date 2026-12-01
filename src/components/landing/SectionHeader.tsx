import { cn } from "@/lib/utils";
import { RichTitle } from "./Highlight";

export function SectionHeader({
  eyebrow,
  title,
  description,
  align = "center",
  className,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  align?: "center" | "left";
  className?: string;
}) {
  return (
    <div className={cn(align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-xl", className)}>
      <span className="inline-flex items-center rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
        {eyebrow}
      </span>
      <h2 className="mt-3 text-balance text-2xl font-semibold tracking-tight text-slate-900 xs:text-3xl sm:mt-4 sm:text-4xl">
        <RichTitle text={title} />
      </h2>
      {description ? <p className="mt-2.5 text-pretty text-sm text-slate-500 sm:mt-3 sm:text-base">{description}</p> : null}
    </div>
  );
}
