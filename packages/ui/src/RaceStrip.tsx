"use client";

import { type ComponentType, type ReactNode, useEffect, useRef, useState } from "react";

import styles from "./ui.module.css";

export interface RaceStripItem {
  round: number;
  /** Short name, e.g. "Abu Dhabi". */
  name: string;
  /** Display date, e.g. "6. Dez". */
  date: string;
  href: string;
  /** Where the race stands in time. */
  state: "past" | "next" | "upcoming";
  selected: boolean;
  flag?: ReactNode;
}

type LinkLike = ComponentType<{
  href: string;
  className?: string;
  "aria-current"?: "page" | undefined;
  children: ReactNode;
}>;

/**
 * The season as a strip of races (spec 023): every round is a link, the selected one is marked
 * and scrolled into view, the next one carries a marker, past rounds recede. Works as a plain
 * list of links without scripts; the buttons only scroll.
 */
export function RaceStrip({
  items,
  label,
  Link,
  pending,
}: {
  items: ReadonlyArray<RaceStripItem>;
  /** Names the navigation, e.g. "Rennen der Saison 2026". */
  label: string;
  /** The app's link component (Next's `Link`); a plain anchor when omitted. */
  Link?: LinkLike | undefined;
  /** Rendered inside every link; the app puts its pending marker here. */
  pending?: ReactNode;
}): ReactNode {
  const listRef = useRef<HTMLOListElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  // Bring the selected race to the middle, moving only the strip, never the page.
  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector<HTMLElement>("[aria-current='page']");
    if (!list || !current) return;
    list.scrollLeft = current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
  }, [items]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const update = (): void =>
      setEdges({
        start: list.scrollLeft > 4,
        end: list.scrollLeft + list.clientWidth < list.scrollWidth - 4,
      });
    update();
    list.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      list.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [items]);

  function scrollBy(direction: 1 | -1): void {
    const list = listRef.current;
    list?.scrollBy({ left: direction * list.clientWidth * 0.8, behavior: "smooth" });
  }

  const Anchor: LinkLike = Link ?? (({ children, ...rest }) => <a {...rest}>{children}</a>);

  return (
    <nav className={styles.strip} aria-label={label}>
      <button
        type="button"
        className={styles.stripButton}
        onClick={() => scrollBy(-1)}
        disabled={!edges.start}
        aria-label="Frühere Rennen"
      >
        <span className={styles.stripArrowLeft} aria-hidden />
      </button>
      <ol
        ref={listRef}
        className={[
          styles.stripList,
          edges.start ? styles.stripFadeStart : "",
          edges.end ? styles.stripFadeEnd : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {items.map((item) => (
          <li key={item.round} className={styles.stripCell}>
            <Anchor
              href={item.href}
              className={[
                styles.stripItem,
                item.selected ? styles.stripSelected : "",
                item.state === "past" ? styles.stripPast : "",
                item.state === "next" ? styles.stripNext : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-current={item.selected ? "page" : undefined}
            >
              <span className={styles.stripRound}>
                {item.round}
                {item.state === "next" ? <span className={styles.stripTag}> nächstes</span> : null}
              </span>
              <span className={styles.stripName}>
                {item.flag}
                {item.name}
              </span>
              <span className={styles.stripDate}>{item.date}</span>
              {pending}
            </Anchor>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className={styles.stripButton}
        onClick={() => scrollBy(1)}
        disabled={!edges.end}
        aria-label="Spätere Rennen"
      >
        <span className={styles.stripArrowRight} aria-hidden />
      </button>
    </nav>
  );
}
