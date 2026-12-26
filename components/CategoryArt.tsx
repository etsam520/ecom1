import type { ArtKey } from "@/lib/catalog";

const THEMES: Record<ArtKey, { from: string; to: string; accent: string }> = {
  cnc: { from: "#1d2b3a", to: "#3b5470", accent: "#f79445" },
  automation: { from: "#2a1f36", to: "#4f3b66", accent: "#f79445" },
  servo: { from: "#3a2415", to: "#8a4a17", accent: "#ffd166" },
  plc: { from: "#172a38", to: "#2f5068", accent: "#f79445" },
  obsolete: { from: "#2b2a36", to: "#4d4a61", accent: "#f79445" },
  hydraulics: { from: "#10313b", to: "#1f5c70", accent: "#f79445" },
  machinery: { from: "#302517", to: "#6b5230", accent: "#f79445" },
  steel: { from: "#24303c", to: "#4d6074", accent: "#f79445" },
  handling: { from: "#2c2218", to: "#6b4523", accent: "#f79445" },
  electrical: { from: "#2f2810", to: "#7d5e12", accent: "#ffd166" },
  bearings: { from: "#1e2d2d", to: "#3c5959", accent: "#f79445" },
  safety: { from: "#3b2013", to: "#a8481b", accent: "#ffd166" },
};

function ArtGlyph({ art, accent }: { art: ArtKey; accent: string }) {
  const common = {
    fill: "none",
    stroke: "#ffffff",
    strokeOpacity: 0.92,
    strokeWidth: 2.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (art) {
    case "cnc":
      return (
        <g {...common}>
          <rect x="46" y="32" width="108" height="76" rx="7" fill="rgba(255,255,255,0.06)" />
          <rect x="57" y="43" width="50" height="36" rx="4" fill="rgba(255,255,255,0.10)" />
          <rect x="116" y="43" width="20" height="28" rx="3" fill={accent} stroke="none" />
          <path d="M126 71v12" />
          <path d="M121 83h10l-5 12z" fill="#fff" stroke="none" />
          <rect x="64" y="88" width="60" height="9" rx="2" fill="rgba(255,255,255,0.16)" />
          <rect x="146" y="46" width="16" height="24" rx="2" fill="rgba(255,255,255,0.10)" />
          <circle cx="154" cy="53" r="1.8" fill={accent} stroke="none" />
          <circle cx="154" cy="60" r="1.8" fill="#fff" stroke="none" />
          <path d="M34 114h132" />
          <path d="M126 96l-7 6M126 96l7 6M126 99v9" stroke={accent} strokeWidth="2" />
        </g>
      );
    case "automation":
      return (
        <g {...common}>
          <path d="M54 110h44l-8-16H62z" fill="rgba(255,255,255,0.12)" />
          <circle cx="76" cy="88" r="8" fill={accent} stroke="none" />
          <path d="M76 88l30-28" strokeWidth="6" />
          <circle cx="106" cy="60" r="7" fill="#fff" stroke="none" style={{ fillOpacity: 0.92 }} />
          <path d="M106 60l32 14" strokeWidth="6" />
          <circle cx="138" cy="74" r="6" />
          <path d="M144 70l14-6M144 78l14 6M158 64v-6M158 84v6" />
          <path d="M40 78a62 62 0 0 1 26-34" strokeDasharray="4 6" stroke={accent} />
          <path d="M158 38l8-4-2 9" stroke={accent} />
        </g>
      );
    case "servo":
      return (
        <g {...common}>
          <rect x="52" y="52" width="76" height="42" rx="9" fill="rgba(255,255,255,0.08)" />
          <path d="M66 60v26M74 60v26M114 60v26M122 60v26" strokeOpacity="0.45" />
          <rect x="88" y="52" width="10" height="42" fill={accent} stroke="none" />
          <rect x="128" y="66" width="30" height="14" rx="3" fill="rgba(255,255,255,0.16)" />
          <rect x="40" y="58" width="14" height="30" rx="4" fill="rgba(255,255,255,0.12)" />
          <path d="M58 94v12h62v-12" />
          <path d="M146 46a34 34 0 0 1 14 16" stroke={accent} />
          <path d="M160 54l2 10-10-3" stroke={accent} />
          <path d="M44 42a38 38 0 0 1 20-12" stroke={accent} strokeOpacity="0.7" />
        </g>
      );
    case "plc":
      return (
        <g {...common}>
          <path d="M36 110h128" />
          <rect x="44" y="44" width="24" height="60" rx="3" fill="rgba(255,255,255,0.08)" />
          <rect x="72" y="38" width="30" height="66" rx="3" fill={accent} stroke="none" />
          <rect x="106" y="44" width="24" height="60" rx="3" fill="rgba(255,255,255,0.08)" />
          <rect x="134" y="48" width="22" height="56" rx="3" fill="rgba(255,255,255,0.08)" />
          <path d="M50 54h12M50 60h12M50 66h12M112 54h12M112 60h12M112 66h12M140 58h10M140 64h10" strokeOpacity="0.6" />
          <circle cx="79" cy="48" r="2.4" fill="#fff" stroke="none" />
          <circle cx="86" cy="48" r="2.4" fill="#fff" stroke="none" />
          <circle cx="93" cy="48" r="2.4" fill="#fff" stroke="none" />
          <path d="M58 76v24M82 88v24M118 76v24M145 88v24" strokeOpacity="0.55" />
          <path d="M80 76h14M80 82h14" strokeOpacity="0.8" />
        </g>
      );
    case "obsolete":
      return (
        <g {...common}>
          <rect x="66" y="42" width="60" height="56" rx="6" fill="rgba(255,255,255,0.08)" />
          <rect x="80" y="56" width="32" height="28" rx="4" fill={accent} stroke="none" />
          <path d="M66 52H54M66 62H54M66 72H54M66 82H54M126 52h12M126 62h12M126 72h12M126 82h12" />
          <path d="M76 42V32M88 42V32M100 42V32M112 42V32M76 98v10M88 98v10M100 98v10M112 98v10" />
          <circle cx="140" cy="44" r="11" fill="rgba(255,255,255,0.1)" />
          <path d="M140 38v6l4 3" />
          <path d="M48 108c8 10 24 14 40 14" strokeDasharray="3 5" stroke={accent} />
        </g>
      );
    case "hydraulics":
      return (
        <g {...common}>
          <rect x="48" y="50" width="72" height="38" rx="5" fill="rgba(255,255,255,0.08)" />
          <rect x="120" y="62" width="42" height="14" rx="3" fill="rgba(255,255,255,0.18)" />
          <rect x="38" y="46" width="12" height="46" rx="3" fill="rgba(255,255,255,0.14)" />
          <rect x="160" y="57" width="10" height="24" rx="3" fill="rgba(255,255,255,0.14)" />
          <rect x="74" y="50" width="9" height="38" fill={accent} stroke="none" />
          <path d="M56 88v14h30" stroke={accent} />
          <circle cx="96" cy="102" r="8" />
          <path d="M96 96v6l4 3" />
          <path d="M46 36c0-4 4-4 4-8M58 36c0-4 4-4 4-8" stroke={accent} strokeOpacity="0.8" />
        </g>
      );
    case "machinery":
      return (
        <g {...common}>
          <rect x="44" y="34" width="14" height="74" rx="3" fill="rgba(255,255,255,0.12)" />
          <rect x="142" y="34" width="14" height="74" rx="3" fill="rgba(255,255,255,0.12)" />
          <rect x="44" y="34" width="112" height="18" rx="3" fill="rgba(255,255,255,0.16)" />
          <path d="M64 52h72l-8 24H72z" fill={accent} stroke="none" />
          <rect x="58" y="80" width="84" height="12" rx="2" fill="rgba(255,255,255,0.18)" />
          <path d="M56 76h88" stroke={accent} strokeWidth="3" />
          <rect x="116" y="62" width="22" height="14" rx="3" fill="rgba(255,255,255,0.14)" />
          <path d="M34 116h132" />
        </g>
      );
    case "steel":
      return (
        <g {...common}>
          <rect x="52" y="40" width="96" height="11" rx="2" fill="rgba(255,255,255,0.16)" />
          <rect x="92" y="51" width="16" height="32" fill="rgba(255,255,255,0.1)" />
          <rect x="52" y="83" width="96" height="11" rx="2" fill="rgba(255,255,255,0.16)" />
          <rect x="95" y="58" width="10" height="18" fill={accent} stroke="none" />
          <path d="M64 64h22M64 70h22M64 76h22" strokeOpacity="0.5" />
          <path d="M40 108h120M54 116h92" />
          <path d="M154 48l10 10M154 58l10 10" stroke={accent} strokeOpacity="0.8" />
        </g>
      );
    case "handling":
      return (
        <g {...common}>
          <rect x="46" y="72" width="58" height="30" rx="5" fill="rgba(255,255,255,0.12)" />
          <path d="M62 72V50h30v22" fill="rgba(255,255,255,0.08)" />
          <path d="M112 42v62M120 42v62" strokeWidth="3" />
          <path d="M112 100h42v-8" />
          <rect x="126" y="68" width="30" height="24" rx="2" fill={accent} stroke="none" />
          <path d="M126 76h30" stroke="#fff" strokeOpacity="0.6" />
          <circle cx="64" cy="104" r="9" fill="#17222e" />
          <circle cx="96" cy="104" r="7" fill="#17222e" />
          <path d="M36 116h128" />
        </g>
      );
    case "electrical":
      return (
        <g {...common}>
          <rect x="66" y="50" width="62" height="50" rx="5" fill="rgba(255,255,255,0.1)" />
          <path d="M74 50v-12M88 50v-12M102 50v-12M116 50v-12M82 38h12M96 38h12M110 38h12" strokeOpacity="0.8" />
          <path d="M58 58h8M58 66h8M58 74h8M58 82h8M128 58h8M128 66h8M128 74h8M128 82h8" strokeOpacity="0.5" />
          <path d="M99 55l-12 22h10l-4 18 16-24h-11l5-16z" fill={accent} stroke="none" />
          <path d="M44 112h106M88 112v8M100 112v8M112 112v8M82 120h36" strokeOpacity="0.7" />
        </g>
      );
    case "bearings":
      return (
        <g {...common}>
          <circle cx="88" cy="62" r="36" fill="rgba(255,255,255,0.08)" />
          <circle cx="88" cy="62" r="17" />
          <circle cx="88" cy="62" r="27" strokeOpacity="0.6" strokeDasharray="2 6" />
          <circle cx="88" cy="35" r="5.5" fill={accent} stroke="none" />
          <circle cx="115" cy="62" r="5.5" fill="#fff" stroke="none" />
          <circle cx="88" cy="89" r="5.5" fill={accent} stroke="none" />
          <circle cx="61" cy="62" r="5.5" fill="#fff" stroke="none" />
          <path d="M140 86l26 15-30 5z" fill={accent} stroke="none" />
          <path d="M144 96l8 4" stroke="#17222e" strokeWidth="2" />
          <path d="M36 116h128" />
        </g>
      );
    case "safety":
      return (
        <g {...common}>
          <path d="M58 74a34 34 0 0 1 68 0z" fill="rgba(255,255,255,0.14)" />
          <rect x="48" y="74" width="88" height="9" rx="4.5" fill="rgba(255,255,255,0.22)" />
          <path d="M78 44c6-8 22-8 28 0" />
          <path d="M92 40v34" strokeOpacity="0.55" />
          <path d="M74 52l-4 22M110 52l4 22" strokeOpacity="0.35" />
          <path d="M140 66l16 6v18c0 12-8 20-16 24-8-4-16-12-16-24V72z" fill={accent} stroke="none" />
          <path d="M133 88l6 6 10-12" stroke="#17222e" strokeWidth="3" />
        </g>
      );
    default:
      return null;
  }
}

export default function CategoryArt({
  art,
  className = "",
}: {
  art: ArtKey;
  className?: string;
}) {
  const theme = THEMES[art] ?? THEMES.machinery;
  const gridId = `art-grid-${art}`;
  return (
    <div
      className={`relative isolate overflow-hidden ${className}`}
      style={{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})` }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 200 140"
        className="absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern id={gridId} width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="200" height="140" fill={`url(#${gridId})`} />
        <circle cx="170" cy="16" r="44" fill="rgba(255,255,255,0.06)" />
        <circle cx="18" cy="132" r="36" fill="rgba(0,0,0,0.12)" />
        <ArtGlyph art={art} accent={theme.accent} />
      </svg>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />
    </div>
  );
}
