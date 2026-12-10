import type { ImageResponse } from "next/og";

import OpenGraphImage, {
  alt as ogAlt,
  contentType as ogType,
  size as ogSize,
} from "./opengraph-image";

// Same card for Twitter/X as for Open Graph (spec 021).
export const alt = ogAlt;
export const size = ogSize;
export const contentType = ogType;

export default function TwitterImage(): ImageResponse {
  return OpenGraphImage();
}
