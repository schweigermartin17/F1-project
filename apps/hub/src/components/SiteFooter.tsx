import type { ReactNode } from "react";

/** Names the sources: OpenLigaDB's data is under the ODbL, which asks for the credit. */
export function SiteFooter(): ReactNode {
  return (
    <footer className="siteFooter">
      Daten: Formel 1 von <a href="https://github.com/jolpica/jolpica-f1">Jolpica</a>, Bundesliga
      von <a href="https://www.openligadb.de">OpenLigaDB</a> (ODbL). Ein privates Projekt, ohne
      Verbindung zu den Verbänden und Ligen.
    </footer>
  );
}
