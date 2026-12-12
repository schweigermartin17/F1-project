# 030 – A link to the hub that shows what it is

## Why

A page walk on 2026-12-12 (desktop and phone, all hub pages) found no errors, but two things about how the hub
presents itself elsewhere: a shared link has no preview image, so in a chat it is a bare address; and the
description still says "Formel 1 und Bundesliga" although the hub has covered four sports since spec 027.

## What

- **A preview image** for shared links, the same for every page of the hub: the name, one line that says what
  it is, and the four sports in their colours.
- **A description that is true**: all four sports.

## Acceptance

1. Every hub page carries `og:image` with an absolute address on the hub's own domain, 1200 × 630, and a text
   alternative.
2. The description names Formula 1, Bundesliga, NFL and ski jumping.
3. No new dependency, no data change; the two Formula 1 sites are unchanged.
