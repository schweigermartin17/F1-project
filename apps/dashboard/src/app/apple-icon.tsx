import { iconMarkup } from "@f1/shared/og";
import { ImageResponse } from "next/og";
import type { ReactElement } from "react";

// Home-screen icon (spec 021): three kerb blocks on ink, drawn from the design tokens.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon(): ImageResponse {
  return new ImageResponse(iconMarkup(size.width) as unknown as ReactElement, size);
}
