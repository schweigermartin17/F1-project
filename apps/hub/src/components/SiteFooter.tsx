import type { ReactNode } from "react";

/** Names the sources: OpenLigaDB (ODbL) and Wikipedia (CC BY-SA) ask for the credit. */
export function SiteFooter(): ReactNode {
  return (
    <footer className="siteFooter">
      Daten: Formel 1 von <a href="https://github.com/jolpica/jolpica-f1">Jolpica</a>, Bundesliga
      von <a href="https://www.openligadb.de">OpenLigaDB</a> (ODbL), NFL von ESPN, Skispringen aus
      der <a href="https://en.wikipedia.org/wiki/FIS_Ski_Jumping_World_Cup">Wikipedia</a> (CC BY-SA
      4.0). Ein privates Projekt, ohne Verbindung zu den Verbänden und Ligen.
    </footer>
  );
}
