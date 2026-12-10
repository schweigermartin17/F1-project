"use client";

import { PendingBar } from "@f1/ui";
import Link, { useLinkStatus } from "next/link";
import type { ReactNode } from "react";

/** Next's link for the race strip: client navigation that keeps the scroll position. */
export function StripLink(props: {
  href: string;
  className?: string;
  "aria-current"?: "page" | undefined;
  children: ReactNode;
}): ReactNode {
  return <Link {...props} prefetch={false} scroll={false} />;
}

/** Shows the loading line on the race that was clicked (spec 023). */
export function StripPending(): ReactNode {
  const { pending } = useLinkStatus();
  return <PendingBar active={pending} />;
}
