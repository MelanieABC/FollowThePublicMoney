import { ImageResponse } from "next/og"

export const alt = "Follow The Public Money — עקוב אחרי הכסף הציבורי"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          background: "linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #0a0a0a 100%)",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, sans-serif",
          position: "relative",
        }}
      >
        {/* Grid pattern overlay */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "linear-gradient(rgba(59,130,246,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.05) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />

        {/* Logo */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 80,
            height: 80,
            borderRadius: 16,
            background: "linear-gradient(135deg, #3b82f6, #2563eb)",
            boxShadow: "0 0 40px rgba(59,130,246,0.3)",
            marginBottom: 32,
            fontSize: 28,
            fontWeight: 700,
            color: "white",
          }}
        >
          FTM
        </div>

        {/* Title */}
        <div
          style={{
            fontSize: 48,
            fontWeight: 700,
            color: "white",
            marginBottom: 12,
            textAlign: "center",
          }}
        >
          Follow the Public Money
        </div>

        {/* Hebrew subtitle */}
        <div
          style={{
            fontSize: 32,
            color: "#93c5fd",
            marginBottom: 32,
            textAlign: "center",
            direction: "rtl",
          }}
        >
          עקוב אחרי הכסף הציבורי
        </div>

        {/* Description */}
        <div
          style={{
            fontSize: 18,
            color: "#a3a3a3",
            textAlign: "center",
            maxWidth: 740,
          }}
        >
          Foreign State-Entity Donations | Entity Unification | Official Registry Data
        </div>

        {/* Bottom border accent */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 4,
            background: "linear-gradient(90deg, transparent, #3b82f6, transparent)",
          }}
        />
      </div>
    ),
    { ...size }
  )
}
