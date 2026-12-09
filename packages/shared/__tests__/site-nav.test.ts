import { describe, expect, it } from "vitest";

import { DASHBOARD_URL, PREDICTOR_URL, SITE_LINKS, siteHref } from "../src/site-nav.js";

describe("site navigation", () => {
  it("links inside an app by path and across apps by absolute URL", () => {
    const live = SITE_LINKS.find((l) => l.key === "live")!;
    const prediction = SITE_LINKS.find((l) => l.key === "prediction")!;
    expect(siteHref(live, "dashboard")).toBe("/live");
    expect(siteHref(live, "predictor")).toBe(`${DASHBOARD_URL}/live`);
    expect(siteHref(prediction, "predictor")).toBe("/");
    expect(siteHref(prediction, "dashboard")).toBe(PREDICTOR_URL);
  });
});
