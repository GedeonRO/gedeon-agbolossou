import { ImageResponse } from "next/og";
import { site } from "@/content/site";
import { getDictionary } from "@/lib/content/cached";
import { defaultLocale, hasLocale } from "@/lib/i18n";

export const alt = `${site.name} — portfolio`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const t = await getDictionary(hasLocale(lang) ? lang : defaultLocale);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background:
            "radial-gradient(circle at 85% 10%, rgba(139,123,255,0.45), transparent 50%), radial-gradient(circle at 10% 90%, rgba(77,226,240,0.3), transparent 50%), #07070b",
          color: "#f3f2f8",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 999,
              background: "#f3f2f8",
              color: "#07070b",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 26,
              fontWeight: 700,
            }}
          >
            {site.initials}
          </div>
          <div style={{ fontSize: 28, color: "#a3a2b4" }}>{t.meta.role}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 104, fontWeight: 700, letterSpacing: -4, lineHeight: 1 }}>{site.name}</div>
          <div style={{ marginTop: 28, fontSize: 40, color: "#d4ff4f" }}>
            {`${t.hero.titleBefore} ${t.hero.titleAccent}`}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
