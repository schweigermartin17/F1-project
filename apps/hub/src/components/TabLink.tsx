"use client";

import Link from "next/link";
import type { ReactNode } from "react";

/** Next's link for `Tabs`: client navigation that keeps the scroll position. */
export function TabLink(props: {
  href: string;
  className?: string;
  "aria-current"?: "page" | undefined;
  children: ReactNode;
}): ReactNode {
  return <Link {...props} scroll={false} />;
}
