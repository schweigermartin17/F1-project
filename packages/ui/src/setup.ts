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
