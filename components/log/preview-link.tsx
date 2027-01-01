import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@/components/ui/link";
import { Tooltip } from "@/components/ui/tooltip";
import { proseLink } from "./entry-link";

const cache = new Map<string, unknown>();

/** Fetch on mount so the tooltip is ready. A failed fetch leaves it bare. */
export function usePreview<T>(url: string): T | undefined {
  const [data, setData] = useState(() => cache.get(url) as T | undefined);
  useEffect(() => {
    if (cache.has(url)) return;
    let live = true;
    fetch(url)
      .then((res) => (res.ok ? res.json() : undefined))
      .then((json) => {
        if (!json) return;
        cache.set(url, json);
        if (live) setData(json);
      }, () => {});
    return () => { live = false; };
  }, [url]);
  return data;
}

export function PreviewLink({ href, content, children }: {
  href: string; content: ReactNode; children: ReactNode;
}) {
  return (
    <Tooltip
      content={content}
      openDelay={200}
      closeDelay={100}
      showArrow
      contentProps={{
        bg: "gray.950", borderColor: "accent.subtle", borderWidth: "1px", rounded: "md", shadow: "lg", p: 2,
      }}
    >
      <Link href={href} {...proseLink}>{children}</Link>
    </Tooltip>
  );
}
