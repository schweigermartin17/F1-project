# 030 – Plan

- `apps/hub/src/app/opengraph-image.tsx`: Next's file convention with `ImageResponse` from `next/og` (part of
  Next, no new dependency). Dark ground like the stage, the hub's mark, the title, one line, four chips in the
  sports' colours from `globals.css`. Rendered at build time.
- `layout.tsx`: `metadataBase` with the hub's address so the image address is absolute, the new description,
  and `openGraph`/`twitter` basics (site name, locale, large card).
- A test is not written: the image is a build artefact. It is checked by building, fetching the image and
  reading the page's head.
