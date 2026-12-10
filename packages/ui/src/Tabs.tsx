"use client";

import { motion } from "motion/react";
import { type ComponentType, type ReactNode, useId, useState } from "react";

import styles from "./ui.module.css";

type LinkLike = ComponentType<{
  href: string;
  className?: string;
  "aria-current"?: "page" | undefined;
  children: ReactNode;
}>;

export interface TabLink {
  key: string;
  label: string;
  href: string;
}

/**
 * Tabs for views that are URLs (spec 024): a row of links, the current one marked by a pill
 * that slides. A navigation, not an ARIA tablist: each tab loads its own page.
 */
export function Tabs({
  tabs,
  current,
  label,
  Link,
}: {
  tabs: ReadonlyArray<TabLink>;
  current: string;
  label: string;
  Link?: LinkLike | undefined;
}): ReactNode {
  const markerId = useId();
  const Anchor: LinkLike = Link ?? (({ children, ...rest }) => <a {...rest}>{children}</a>);
  return (
    <nav className={styles.tabs} aria-label={label}>
      {tabs.map((t) => {
        const active = t.key === current;
        return (
          <Anchor
            key={t.key}
            href={t.href}
            className={(active ? `${styles.tab} ${styles.tabActive}` : styles.tab) ?? ""}
            aria-current={active ? "page" : undefined}
          >
            {active ? <motion.span layoutId={markerId} className={styles.tabMarker} /> : null}
            <span className={styles.tabLabel}>{t.label}</span>
          </Anchor>
        );
      })}
    </nav>
  );
}

export interface Panel {
  key: string;
  label: string;
  content: ReactNode;
}

/**
 * Panels behind tabs, switched on the client (spec 024): one of several views of the same thing
 * is shown, the others stay a click away. A proper ARIA tablist with arrow-key movement.
 */
export function PanelTabs({
  panels,
  label,
  initial,
}: {
  panels: ReadonlyArray<Panel>;
  label: string;
  initial?: string | undefined;
}): ReactNode {
  const id = useId();
  const [current, setCurrent] = useState(initial ?? panels[0]?.key ?? "");
  const index = Math.max(
    0,
    panels.findIndex((p) => p.key === current),
  );
  const shown = panels[index];

  function onKeyDown(event: React.KeyboardEvent): void {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = panels[(index + step + panels.length) % panels.length];
    if (!next) return;
    setCurrent(next.key);
    document.getElementById(`${id}-tab-${next.key}`)?.focus();
  }

  return (
    <div>
      <div className={styles.tabs} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
        {panels.map((p) => {
          const active = p.key === shown?.key;
          return (
            <button
              key={p.key}
              id={`${id}-tab-${p.key}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`${id}-panel`}
              tabIndex={active ? 0 : -1}
              className={active ? `${styles.tab} ${styles.tabActive}` : styles.tab}
              onClick={() => setCurrent(p.key)}
            >
              {active ? <motion.span layoutId={id} className={styles.tabMarker} /> : null}
              <span className={styles.tabLabel}>{p.label}</span>
            </button>
          );
        })}
      </div>
      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={shown ? `${id}-tab-${shown.key}` : undefined}
        className={styles.tabPanel}
      >
        {shown?.content}
      </div>
    </div>
  );
}
