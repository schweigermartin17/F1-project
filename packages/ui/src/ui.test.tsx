import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Collapse, CountUp, NOSCRIPT_MOTION_CSS, SegmentedControl, StartLights } from "./index";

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
