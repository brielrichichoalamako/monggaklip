import { Fragment } from "react";
import { cn } from "@/lib/utils";

const URL_PATTERN = /\b((?:https?:\/\/|www\.)[^\s<>"']+)/gi;
const TRAILING_PUNCTUATION = /[.,;:!?]+$/;

function splitTrailingPunctuation(raw: string): { url: string; trailing: string } {
  let url = raw;
  let trailing = "";

  const punctMatch = url.match(TRAILING_PUNCTUATION);
  if (punctMatch) {
    trailing = punctMatch[0] + trailing;
    url = url.slice(0, -punctMatch[0].length);
  }

  // Lepas kurung/siku penutup yang tidak punya pasangan di dalam URL (mis. "(https://youtu.be/abc)")
  while (url.endsWith(")") || url.endsWith("]") || url.endsWith("}")) {
    const close = url.slice(-1);
    const open = close === ")" ? "(" : close === "]" ? "[" : "{";
    const openCount = url.split(open).length - 1;
    const closeCount = url.split(close).length - 1;
    if (closeCount > openCount) {
      trailing = close + trailing;
      url = url.slice(0, -1);
    } else {
      break;
    }
  }

  return { url, trailing };
}

function toSafeHref(url: string): string | null {
  const candidate = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Menampilkan teks multi-baris dan otomatis mengubah URL (http://, https://, www.)
 * menjadi tautan yang aman dan bisa diklik oleh pengguna.
 */
export function LinkedText({ text, className }: { text: string; className?: string }) {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index ?? 0;
    const raw = match[0];

    if (start > lastIndex) {
      nodes.push(<Fragment key={`t-${lastIndex}`}>{text.slice(lastIndex, start)}</Fragment>);
    }

    const { url, trailing } = splitTrailingPunctuation(raw);
    const href = toSafeHref(url);

    if (href) {
      nodes.push(
        <a
          key={`a-${start}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all font-medium text-blue-600 underline decoration-blue-300 underline-offset-2 hover:text-blue-700 hover:decoration-blue-500"
        >
          {url}
        </a>,
      );
      if (trailing) {
        nodes.push(<Fragment key={`p-${start}`}>{trailing}</Fragment>);
      }
    } else {
      nodes.push(<Fragment key={`r-${start}`}>{raw}</Fragment>);
    }

    lastIndex = start + raw.length;
  }

  if (lastIndex < text.length) {
    nodes.push(<Fragment key={`t-${lastIndex}`}>{text.slice(lastIndex)}</Fragment>);
  }

  return <p className={cn("whitespace-pre-line", className)}>{nodes}</p>;
}
