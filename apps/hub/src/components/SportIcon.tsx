import type { ReactNode } from "react";

/**
 * One mark per sport (spec 028), own line drawings on a 24 px grid: a chequered flag, a ball, the
 * laced ball, and a jumper's flight off the hill. Decorative; the name always stands next to it.
 */
const PATHS: Record<string, ReactNode> = {
  f1: (
    <>
      <path d="M5 21V4" />
      <path d="M5 4h14v10H5" />
      <path d="M9.7 4v10M14.3 4v10M5 9h14" />
    </>
  ),
  fussball: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m12 7.5 4.3 3.1-1.6 5h-5.4l-1.6-5z" />
      <path d="M12 3v4.5M16.3 10.6l4.2-1.4M14.7 15.6l2.6 3.6M9.3 15.6l-2.6 3.6M7.7 10.6 3.5 9.2" />
    </>
  ),
  football: (
    <>
      <path d="M4 20c-1-7 2-13 9-15 3-.8 5.500-.800 7-.5.3 1.500.3 4-.5 7-2 7-8 10-15 9z" />
      <path d="m9 15 6-6M10.500 11.500l2 2M12.500 9.500l2 2" />
    </>
  ),
  skispringen: (
    <>
      <path d="M3 5c5 0 7 3 9 8s5 6 9 6" />
      <path d="m12 6 7-2.500M14.500 3l2.500 2.500" />
    </>
  ),
};

export function SportIcon({ sport, size = 24 }: { sport: string; size?: number }): ReactNode {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {PATHS[sport] ?? <circle cx="12" cy="12" r="9" />}
    </svg>
  );
}
