import { ImageResponse } from "next/og"
import { readFile } from "node:fs/promises"
import path from "node:path"

export const alt = "עקוב אחרי הכסף הציבורי — Follow The Public Money"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function Image() {
  const fontsDir = path.join(process.cwd(), "app", "fonts")
  const [regularFont, boldFont] = await Promise.all([
    readFile(path.join(fontsDir, "hebrew-regular.ttf")),
    readFile(path.join(fontsDir, "hebrew-bold.ttf")),
  ])

  return new ImageResponse(
    (
      <div
        style={{
          background: "linear-gradient(135deg, #0a0a0a 0%, #111827 55%, #0a0a0a 100%)",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "FTMHebrew",
          position: "relative",
          padding: "48px",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "linear-gradient(rgba(59,130,246,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.06) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 84,
            height: 84,
            borderRadius: 18,
            background: "linear-gradient(135deg, #3b82f6, #2563eb)",
            boxShadow: "0 0 40px rgba(59,130,246,0.35)",
            marginBottom: 28,
            fontSize: 30,
            fontWeight: 700,
            color: "white",
          }}
        >
          FTM
        </div>

        <div
          style={{
            fontSize: 52,
            fontWeight: 700,
            color: "white",
            marginBottom: 14,
            textAlign: "center",
            direction: "rtl",
          }}
        >
          עקוב אחרי הכסף הציבורי
        </div>

        <div
          style={{
            fontSize: 28,
            fontWeight: 400,
            color: "#93c5fd",
            marginBottom: 28,
            textAlign: "center",
            direction: "rtl",
          }}
        >
          מי מממן את העמותות בישראל?
        </div>

        <div
          style={{
            fontSize: 19,
            color: "#cbd5e1",
            textAlign: "center",
            maxWidth: 820,
            direction: "rtl",
          }}
        >
          נתונים רשמיים מרשם העמותות (data.gov.il), מפתח התקציב ו-ProPublica
        </div>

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
    {
      ...size,
      fonts: [
        { name: "FTMHebrew", data: regularFont, style: "normal", weight: 400 },
        { name: "FTMHebrew", data: boldFont, style: "normal", weight: 700 },
      ],
    }
  )
}
