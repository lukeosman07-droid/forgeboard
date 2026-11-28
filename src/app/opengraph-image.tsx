import { ImageResponse } from "next/og";

// The preview card shown when a Forgeboard link is shared (LinkedIn, Slack,
// Reddit, iMessage). Built at build time; uses the default font.
export const alt = "Forgeboard: project control for engineering and construction teams";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const ROWS: [string, string, string, string][] = [
  ["RFI-004", "Discharge header material at wall penetration", "Atlas Pump Co.", "Open"],
  ["RFI-003", "Anchor bolt embedment at existing pump pad", "Jen Alvarez", "Overdue"],
  ["RFI-002", "City PLC standard for SCADA integration", "Priya Shah", "Answered"],
];

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#020617",
          padding: "64px 72px",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              background: "#f97316",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#020617",
              fontSize: 26,
              fontWeight: 700,
            }}
          >
            F
          </div>
          <div style={{ fontSize: 30, fontWeight: 600 }}>Forgeboard</div>
        </div>

        <div style={{ marginTop: 44, fontSize: 60, fontWeight: 700, lineHeight: 1.08, letterSpacing: -1.5, maxWidth: 980 }}>
          Every RFI, submittal and deadline on your projects, in one system.
        </div>
        <div style={{ marginTop: 18, fontSize: 26, color: "#94a3b8" }}>Project control for engineering and construction teams</div>

        <div
          style={{
            marginTop: "auto",
            display: "flex",
            flexDirection: "column",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 14,
            background: "#0b1120",
          }}
        >
          {ROWS.map(([n, subject, court, status], i) => (
            <div
              key={n}
              style={{
                display: "flex",
                alignItems: "center",
                padding: "14px 22px",
                fontSize: 20,
                borderTop: i ? "1px solid rgba(255,255,255,0.07)" : "none",
              }}
            >
              <div style={{ width: 120, color: "#94a3b8" }}>{n}</div>
              <div style={{ flex: 1, color: "#f1f5f9" }}>{subject}</div>
              <div style={{ width: 190, color: "#94a3b8" }}>{court}</div>
              <div
                style={{
                  width: 120,
                  display: "flex",
                  justifyContent: "center",
                  borderRadius: 999,
                  padding: "4px 0",
                  fontSize: 17,
                  fontWeight: 600,
                  color: status === "Answered" ? "#020617" : status === "Overdue" ? "#fecaca" : "#020617",
                  background: status === "Answered" ? "#0ea5e9" : status === "Overdue" ? "rgba(239,68,68,0.25)" : "#f59e0b",
                }}
              >
                {status}
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
