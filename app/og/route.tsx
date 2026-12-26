import { ImageResponse } from "next/og";
import { MAX_INQUIRY_DEALERS, site } from "@/lib/site";

const SIZE = { width: 1200, height: 630 };

const KIND_LABELS: Record<string, string> = {
  site: "Dealer-quoted industrial supply",
  page: "Dealer-quoted industrial supply",
  product: "Product · Request dealer quotes",
  dealer: "Dealer · FirmExpo network",
  category: "Category · Industrial supply",
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const kind = (searchParams.get("kind") ?? "site").toLowerCase();
  const safeKind = kind in KIND_LABELS ? kind : "site";
  const title = (searchParams.get("title") ?? "").trim().slice(0, 120) || `${site.name}`;
  const defaultSubtitle =
    safeKind === "site"
      ? `Select products. Send one inquiry. Get quotes from up to ${MAX_INQUIRY_DEALERS} matching dealers.`
      : "Industrial sourcing, quoted by dealers — no online checkout.";
  const subtitle = (searchParams.get("subtitle") ?? "").trim().slice(0, 150) || defaultSubtitle;
  const kicker = KIND_LABELS[safeKind] ?? KIND_LABELS.site;
  const titleSize = title.length > 72 ? 50 : title.length > 46 ? 60 : 74;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #17222e 0%, #1c2a39 52%, #2b1c0f 100%)",
          color: "#fffdf9",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            right: -140,
            top: -160,
            width: 520,
            height: 520,
            borderRadius: 9999,
            background: "radial-gradient(circle, rgba(236,116,10,0.55) 0%, rgba(236,116,10,0) 70%)",
            display: "flex",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div
              style={{
                width: 58,
                height: 58,
                borderRadius: 16,
                background: "#ec740a",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 26,
                fontWeight: 800,
                color: "#fffdf9",
                marginRight: 18,
              }}
            >
              FE
            </div>
            <div style={{ display: "flex", fontSize: 30, fontWeight: 700, letterSpacing: -0.5 }}>
              {site.name}
            </div>
          </div>
          <div
            style={{
              display: "flex",
              padding: "10px 22px",
              borderRadius: 9999,
              border: "1px solid rgba(236,116,10,0.6)",
              background: "rgba(236,116,10,0.14)",
              color: "#ffb072",
              fontSize: 19,
              fontWeight: 600,
              letterSpacing: 1.5,
              textTransform: "uppercase",
            }}
          >
            {kicker}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", maxWidth: 1030 }}>
          <div
            style={{
              display: "flex",
              fontSize: titleSize,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: -1.5,
              color: "#fffdf9",
            }}
          >
            {title}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 24,
              fontSize: 28,
              lineHeight: 1.35,
              color: "rgba(255,253,249,0.74)",
            }}
          >
            {subtitle}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div style={{ width: 64, height: 6, borderRadius: 3, background: "#ec740a", marginRight: 18 }} />
            <div style={{ display: "flex", fontSize: 22, color: "rgba(255,253,249,0.62)" }}>
              One inquiry · Up to {MAX_INQUIRY_DEALERS} dealer quotes · Compare and deal
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 24, fontWeight: 700, color: "#ffb072" }}>
            {site.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}
          </div>
        </div>
      </div>
    ),
    {
      ...SIZE,
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      },
    },
  );
}
