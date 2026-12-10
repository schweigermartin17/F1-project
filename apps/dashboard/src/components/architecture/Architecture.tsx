import { StartLights } from "@f1/ui";
import type { ReactNode } from "react";

import { STATS } from "../../lib/architecture-data";
import { SiteHeader } from "../SiteHeader";
import styles from "./architecture.module.css";
import { ModelExplainer } from "./ModelExplainer";
import { PipelineDiagram } from "./PipelineDiagram";
import { TechStack } from "./TechStack";

/**
 * The /architecture showcase: explains the system for a recruiter-facing audience
 * (Constitution XII) — the live AWS pipeline (interactive), the ML model, and the
 * tech stack. Plain-language leads up top, detail on hover.
 */
export function Architecture(): ReactNode {
  return (
    <>
      <SiteHeader current="architecture" />
      <main id="inhalt" className={styles.page}>
        <header className={styles.heroBanner}>
          <div className={styles.heroInner}>
            <StartLights className={styles.lights} />
            <h1 className={styles.title}>Wie das hier gebaut ist</h1>
            <p className={styles.lead}>
              Ein F1-Portfolio aus zwei Systemen auf einer gemeinsamen AWS-Pipeline: ein{" "}
              <strong>Live-Telemetrie-Dashboard</strong> und ein{" "}
              <strong>ML-Podium-Predictor</strong>. Alles serverless, als Code, mit fast keinen
              Laufkosten. Unten: der Datenfluss in Echtzeit, das Modell und die Werkzeuge dahinter.
            </p>
            <div className={styles.stats}>
              {STATS.map((s) => (
                <div key={s.label} className={styles.stat}>
                  <span className={styles.statValue}>{s.value}</span>
                  <span className={styles.statLabel}>{s.label}</span>
                </div>
              ))}
            </div>
          </div>
        </header>

        <Section
          title="Live-Telemetrie-Pipeline"
          lead="Vom Renndaten-Feed bis in deinen Browser, ohne ständiges Nachladen. Jede Komponente macht genau eine Sache; gepollt wird nur, während eine Session läuft. Fahr mit der Maus über die Bausteine, um zu sehen, was jeder tut."
        >
          <PipelineDiagram />
        </Section>

        <Section
          title="Podium-Predictor"
          lead="Aus historischen Renndaten lernt ein Modell, wer aufs Podium fährt — und erklärt per SHAP, warum. Wichtig: Es nutzt nur Wissen von vor dem Start, damit die Vorhersage ehrlich bleibt."
        >
          <ModelExplainer />
        </Section>

        <Section
          title="Tech-Stack"
          lead="Bewusst gewählt — jede Zeile mit einem Grund. Schlanke Bausteine statt Framework-Ballast."
        >
          <TechStack />
        </Section>

        <footer className={styles.footer}>
          Spec-Driven gebaut (spec → plan → tasks → code). Code + Architektur:{" "}
          <a href="https://github.com/schweigermartin/F1-project" target="_blank" rel="noreferrer">
            GitHub
          </a>
          .
        </footer>
      </main>
    </>
  );
}

function Section({
  children,
  lead,
  title,
}: {
  children: ReactNode;
  lead: string;
  title: string;
}): ReactNode {
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      <p className={styles.sectionLead}>{lead}</p>
      {children}
    </section>
  );
}
