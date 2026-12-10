import type { ReactNode } from "react";

/**
 * A small country flag from flagcdn.com (free, no key). Renders nothing when
 * the code is null. Plain <img> straight from the CDN — no Next optimization,
 * so no Vercel transformation cost.
 */
export function Flag({
  code,
  size = 21,
  title,
  decorative = false,
}: {
  code: string | null;
  size?: number;
  title?: string | undefined;
  /** Beside a name that already says the country: no alternative text. */
  decorative?: boolean;
}): ReactNode {
  if (!code) return null;
  const height = Math.round((size * 3) / 4);
  return (
    <img
      src={`https://flagcdn.com/w40/${code}.png`}
      alt={decorative ? "" : title ? `Flagge ${title}` : code}
      width={size}
      height={height}
      loading="lazy"
      style={{
        borderRadius: 2,
        objectFit: "cover",
        verticalAlign: "middle",
        boxShadow: "0 0 0 1px var(--border)",
        flex: "none",
      }}
    />
  );
}
