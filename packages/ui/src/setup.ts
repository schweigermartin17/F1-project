import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Without vitest globals Testing Library does not clean up by itself.
afterEach(cleanup);

// jsdom has no IntersectionObserver; Motion's in-view detection needs one to exist.
class Observer {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): [] {
    return [];
  }
}
globalThis.IntersectionObserver ??= Observer as unknown as typeof IntersectionObserver;
