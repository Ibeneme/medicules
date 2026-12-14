import { ImageResponse } from "next/og";

/* Branded share image (1200×630) used when a shop or product link is pasted into WhatsApp, X, Facebook, etc. */
export const OG_SIZE = { width: 1200, height: 630 };

export function shopOgImage(o: { title: string; subtitle?: string; badge?: string; price?: string; accent?: string; image?: string; storeName: string }) {
  const accent = /^#[0-9a-f]{6}$/i.test(o.accent ?? "") ? o.accent! : "#111111";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0b0b0c", color: "#fff", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, width: o.image ? 680 : 1200 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ width: 56, height: 56, borderRadius: 14, background: accent, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 40, fontWeight: 800 }}>+</div>
            <div style={{ fontSize: 30, fontWeight: 700 }}>{o.storeName}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {o.badge && <div style={{ display: "flex", alignSelf: "flex-start", padding: "8px 18px", borderRadius: 999, background: "#ffffff1f", fontSize: 24 }}>{o.badge}</div>}
            <div style={{ fontSize: o.title.length > 28 ? 64 : 84, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2 }}>{o.title}</div>
            {o.subtitle && <div style={{ fontSize: 28, color: "#a1a1aa", lineHeight: 1.3 }}>{o.subtitle.slice(0, 110)}</div>}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {o.price && <div style={{ fontSize: 54, fontWeight: 800 }}>{o.price}</div>}
            <div style={{ display: "flex", padding: "14px 30px", borderRadius: 999, background: accent, fontSize: 26, fontWeight: 700 }}>Order online</div>
          </div>
        </div>
        {o.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={o.image} alt="" width={520} height={630} style={{ objectFit: "cover", width: 520, height: 630 }} />
        )}
      </div>
    ),
    OG_SIZE,
  );
}
