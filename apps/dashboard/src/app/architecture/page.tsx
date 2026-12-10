import { pageMetadata } from "@f1/shared";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Architecture } from "../../components/architecture/Architecture";

export const metadata: Metadata = pageMetadata({
  title: "Architektur",
  description:
    "Wie das Projekt gebaut ist: die ereignisgesteuerte AWS-Pipeline vom Feed bis in den Browser, das XGBoost-Modell für die Podium-Vorhersage und der Tech-Stack.",
  path: "/architecture",
});

/** /architecture — recruiter-facing showcase of the system (Constitution XII). */
export default function ArchitecturePage(): ReactNode {
  return <Architecture />;
}
