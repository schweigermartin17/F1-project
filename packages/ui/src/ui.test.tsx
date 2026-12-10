import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  Collapse,
  CountUp,
  NOSCRIPT_MOTION_CSS,
  RaceStrip,
  type RaceStripItem,
  SegmentedControl,
  StartLights,
} from "./index";

describe("CountUp", () => {
  it("renders the final value in the markup", () => {
    render(<CountUp value={442} />);
    expect(screen.getByText("442")).toBeDefined();
  });

  it("formats decimals the German way", () => {
    render(<CountUp value={0.93} decimals={2} />);
    expect(screen.getByText("0,93")).toBeDefined();
  });
});

describe("SegmentedControl", () => {
  const options = [
    { value: "race", label: "Rennen" },
    { value: "quali", label: "Qualifying" },
  ] as const;

  it("marks the chosen option and reports a click on another", () => {
    const onChange = vi.fn();
    render(<SegmentedControl options={options} value="race" onChange={onChange} label="Session" />);
    expect(screen.getByRole("group", { name: "Session" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Rennen" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "Qualifying" }));
    expect(onChange).toHaveBeenCalledWith("quali");
  });
});

describe("Collapse", () => {
  it("holds its content only while open", () => {
    const { rerender } = render(<Collapse open={false}>Begründung</Collapse>);
    expect(screen.queryByText("Begründung")).toBeNull();
    rerender(<Collapse open>Begründung</Collapse>);
    expect(screen.getByText("Begründung")).toBeDefined();
  });
});

describe("StartLights", () => {
  it("renders five lights, hidden from assistive technology", () => {
    const { container } = render(<StartLights />);
    const housing = container.firstElementChild;
    expect(housing?.getAttribute("aria-hidden")).toBe("true");
    expect(housing?.children).toHaveLength(5);
  });
});

describe("NOSCRIPT_MOTION_CSS", () => {
  it("reveals everything that starts hidden", () => {
    expect(NOSCRIPT_MOTION_CSS).toContain("[data-motion]");
    expect(NOSCRIPT_MOTION_CSS).toContain("opacity:1!important");
  });
});

describe("RaceStrip", () => {
  const items: RaceStripItem[] = [
    {
      round: 1,
      name: "Australian",
      date: "8. Mär",
      href: "/?round=1",
      state: "past",
      selected: false,
    },
    {
      round: 2,
      name: "Chinese",
      date: "15. Mär",
      href: "/?round=2",
      state: "next",
      selected: true,
    },
    {
      round: 3,
      name: "Japanese",
      date: "29. Mär",
      href: "/?round=3",
      state: "upcoming",
      selected: false,
    },
  ];

  it("is a named list of links with the selected race marked", () => {
    render(<RaceStrip items={items} label="Rennen der Saison 2026" />);
    expect(screen.getByRole("navigation", { name: "Rennen der Saison 2026" })).toBeDefined();
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/?round=1",
      "/?round=2",
      "/?round=3",
    ]);
    expect(links[1]?.getAttribute("aria-current")).toBe("page");
    expect(links[0]?.getAttribute("aria-current")).toBeNull();
    expect(screen.getByText("nächstes")).toBeDefined();
  });

  it("uses the app's link component and shows its pending slot", () => {
    const Link = ({ href, children }: { href: string; children: React.ReactNode }) => (
      <a href={href} data-app-link>
        {children}
      </a>
    );
    const { container } = render(
      <RaceStrip items={items} label="Rennen" Link={Link} pending={<i data-pending />} />,
    );
    expect(container.querySelectorAll("[data-app-link]")).toHaveLength(3);
    expect(container.querySelectorAll("[data-pending]")).toHaveLength(3);
  });
});
