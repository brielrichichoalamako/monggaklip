import { Fragment } from "react";
import { cn } from "@/lib/utils";

/**
 * Render judul dengan kata ter-highlight. Kata di antara *bintang* diberi gradient biru.
 * Contoh: "Ubah klip jadi *cuan*" -> "cuan" di-highlight.
 */
export function RichTitle({ text, tone = "light" }: { text: string; tone?: "light" | "dark" }) {
  const parts = text.split("*");
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <span
            key={i}
            className={cn(
              "bg-clip-text text-transparent",
              tone === "light" ? "bg-gradient-to-r from-blue-600 to-indigo-500" : "bg-gradient-to-r from-amber-200 to-yellow-300",
            )}
          >
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
