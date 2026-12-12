import { ImageResponse } from "next/og";

// The preview a chat or a search result shows for a link to the hub (spec 030). One image for every page:
// what the hub is, and the four sports in the colours they carry on the site (`globals.css`).
export const alt = "Sporthub: Formel 1, Bundesliga, NFL und Skispringen in einer Wochenansicht";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const SPORTS: readonly (readonly [string, string])[] = [
  ["Formel 1", "#ff4a3d"],
  ["Bundesliga", "#2fc77a"],
  ["NFL", "#f5a623"],
  ["Skispringen", "#56b4ff"],
];

export default function OpengraphImage(): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        color: "#f4f5f7",
        backgroundColor: "#0b0c10",
        backgroundImage:
          "radial-gradient(circle at 12% 0%, rgba(255,74,61,0.34), transparent 46%), radial-gradient(circle at 96% 100%, rgba(86,180,255,0.30), transparent 48%)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          fontSize: 30,
          letterSpacing: 6,
          color: "#aab0bb",
        }}
      >
        <div
          style={{
            width: 22,
            height: 22,
            marginRight: 20,
            borderRadius: 4,
            backgroundColor: "#f4f5f7",
            transform: "rotate(45deg)",
          }}
        />
        SPORT.SCHWEIGER.BUSINESS
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 148, fontWeight: 700, lineHeight: 1, letterSpacing: -4 }}>
          Sporthub
        </div>
        <div style={{ marginTop: 22, fontSize: 40, lineHeight: 1.3, color: "#c9ced8" }}>
          Ergebnisse, Tabellen und Termine. Vier Sportarten, eine Woche.
        </div>
      </div>
      <div style={{ display: "flex" }}>
        {SPORTS.map(([name, colour]) => (
          <div
            key={name}
            style={{
              display: "flex",
              alignItems: "center",
              marginRight: 18,
              padding: "14px 26px",
              borderRadius: 999,
              fontSize: 30,
              border: "2px solid rgba(255,255,255,0.16)",
              backgroundColor: "rgba(255,255,255,0.05)",
            }}
          >
            <div
              style={{
                width: 16,
                height: 16,
                marginRight: 14,
                borderRadius: 999,
                backgroundColor: colour,
              }}
            />
            {name}
          </div>
        ))}
      </div>
    </div>,
    size,
  );
}
