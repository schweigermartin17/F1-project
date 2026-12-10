import { iconMarkup } from "@f1/shared/og";
import { ImageResponse } from "next/og";
import type { ReactElement } from "react";

// Browser tab icon (spec 021): three kerb blocks on ink, drawn from the design tokens.
export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon(): ImageResponse {
  return new ImageResponse(iconMarkup(size.width) as unknown as ReactElement, size);
}
