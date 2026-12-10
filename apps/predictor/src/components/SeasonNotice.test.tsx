import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SeasonNotice } from "./SeasonNotice";
import { SeasonSelector } from "./weekend/SeasonSelector";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(cleanup);

describe("SeasonNotice", () => {
  it("renders the sentence and its one link", () => {
    render(
      <SeasonNotice
        notice={{
          text: "Die Saison 2027 beginnt am 7. März 2027 mit dem Australian Grand Prix.",
          link: { href: "/?season=2027", label: "Zum ersten Rennwochenende 2027" },
        }}
      />,
    );
    expect(screen.getByText(/beginnt am 7\. März 2027/)).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Zum ersten Rennwochenende 2027" }).getAttribute("href"),
    ).toBe("/?season=2027");
  });

  it("renders nothing without a notice", () => {
    const { container } = render(<SeasonNotice notice={null} />);
    expect(container.innerHTML).toBe("");
  });
});

describe("SeasonSelector", () => {
  it("offers every selectable season under a label", () => {
    render(<SeasonSelector season={2026} seasons={[2027, 2026]} />);
    const select = screen.getByLabelText("Saison wählen") as HTMLSelectElement;
    expect(select.value).toBe("2026");
    expect([...select.options].map((o) => o.value)).toEqual(["2027", "2026"]);
  });

  it("is not shown while there is only one season to show", () => {
    const { container } = render(<SeasonSelector season={2026} seasons={[2026]} />);
    expect(container.innerHTML).toBe("");
  });
});
