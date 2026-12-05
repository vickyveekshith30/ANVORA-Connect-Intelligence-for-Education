import { NextRequest } from "next/server";

const PALETTES = [
  { skin: "#E5B494", skinShadow: "#CE9675", hair: "#1B1F34", shirt: "#E2E8F0", jacket: "#18244E", accent: "#02EEFF" },
  { skin: "#D9A07D", skinShadow: "#BE815E", hair: "#161623", shirt: "#F1F5F9", jacket: "#1F2B5B", accent: "#7FA0FF" },
  { skin: "#C98B68", skinShadow: "#AD6F4D", hair: "#11131E", shirt: "#DCE7FF", jacket: "#162145", accent: "#02EEFF" },
  { skin: "#ECC1A3", skinShadow: "#D3A182", hair: "#261E2B", shirt: "#F8FAFC", jacket: "#243570", accent: "#7FA0FF" },
];

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const name = (searchParams.get("name") || "Student").trim();
  const usn = (searchParams.get("usn") || "4AL23CS001").trim().toUpperCase();
  const seed = hashSeed(`${name}:${usn}`);
  const palette = PALETTES[seed % PALETTES.length];
  const isLongHair = /diya|ananya|neha|meera|sneha|kavitha|rajeshwari/i.test(name);

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 440" width="400" height="440" role="img" aria-label="${escapeXml(name)} portrait">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#070B19" />
      <stop offset="55%" stop-color="#0B1024" />
      <stop offset="100%" stop-color="#19285E" />
    </linearGradient>
    <radialGradient id="halo" cx="50%" cy="38%" r="46%">
      <stop offset="0%" stop-color="${palette.accent}" stop-opacity="0.34" />
      <stop offset="55%" stop-color="#4B64BF" stop-opacity="0.16" />
      <stop offset="100%" stop-color="#070B19" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#02EEFF" stop-opacity="0.9" />
      <stop offset="50%" stop-color="#7FA0FF" stop-opacity="0.6" />
      <stop offset="100%" stop-color="#4B64BF" stop-opacity="0.2" />
    </linearGradient>
  </defs>

  <rect width="400" height="440" fill="url(#bg)" />
  <rect width="400" height="440" fill="url(#halo)" />

  <circle cx="200" cy="182" r="142" fill="none" stroke="url(#ring)" stroke-width="2" stroke-dasharray="16 10" />
  <circle cx="200" cy="182" r="118" fill="none" stroke="#7FA0FF" stroke-opacity="0.25" stroke-width="1.2" />

  ${
    isLongHair
      ? `<path d="M126 168 C122 104, 152 68, 200 68 C248 68, 278 104, 274 168 L280 264 C280 278, 258 286, 246 276 L246 196 L154 196 L154 276 C142 286, 120 278, 120 264 Z" fill="${palette.hair}" />`
      : ""
  }

  <path d="M58 440 C66 336, 124 294, 200 294 C276 294, 334 336, 342 440 Z" fill="${palette.jacket}" />
  <path d="M150 298 L200 374 L250 298 L228 288 L172 288 Z" fill="${palette.shirt}" />
  <path d="M192 316 L208 316 L204 378 L196 378 Z" fill="#4B64BF" />
  <path d="M150 298 L172 372 L132 342 Z" fill="#0B1024" fill-opacity="0.35" />
  <path d="M250 298 L228 372 L268 342 Z" fill="#0B1024" fill-opacity="0.35" />

  <rect x="176" y="240" width="48" height="62" rx="22" fill="${palette.skinShadow}" />
  <ellipse cx="136" cy="184" rx="11" ry="18" fill="${palette.skinShadow}" />
  <ellipse cx="264" cy="184" rx="11" ry="18" fill="${palette.skinShadow}" />
  <path d="M138 164 C138 104, 262 104, 262 164 C262 222, 236 262, 200 262 C164 262, 138 222, 138 164 Z" fill="${palette.skin}" />

  ${
    isLongHair
      ? `<path d="M136 156 C138 102, 166 78, 200 78 C234 78, 262 102, 264 156 C248 128, 224 114, 198 118 C174 121, 152 136, 136 156 Z" fill="${palette.hair}" />`
      : `<path d="M134 166 C132 100, 166 72, 204 72 C242 72, 268 100, 266 164 C254 134, 232 120, 202 122 C170 124, 148 136, 134 166 Z" fill="${palette.hair}" />`
  }

  <path d="M161 162 Q174 156 186 161" fill="none" stroke="${palette.hair}" stroke-width="4" stroke-linecap="round" />
  <path d="M214 161 Q226 156 239 162" fill="none" stroke="${palette.hair}" stroke-width="4" stroke-linecap="round" />
  <circle cx="174" cy="176" r="5.5" fill="#111827" />
  <circle cx="226" cy="176" r="5.5" fill="#111827" />
  <circle cx="176" cy="174" r="1.8" fill="#FFFFFF" />
  <circle cx="228" cy="174" r="1.8" fill="#FFFFFF" />
  <path d="M196 180 L194 202 L204 204" fill="none" stroke="${palette.skinShadow}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M180 222 Q200 236 220 222" fill="none" stroke="#8C4B47" stroke-width="3.4" stroke-linecap="round" />

  <rect x="20" y="388" width="128" height="32" rx="16" fill="#070B19" fill-opacity="0.78" stroke="#02EEFF" stroke-opacity="0.45" />
  <text x="84" y="409" text-anchor="middle" fill="#02EEFF" font-family="ui-monospace, monospace" font-size="13" font-weight="700">${escapeXml(usn)}</text>
  <circle cx="362" cy="404" r="16" fill="#070B19" fill-opacity="0.78" stroke="#7FA0FF" stroke-opacity="0.5" />
  <text x="362" y="409" text-anchor="middle" fill="#E2E8F0" font-family="sans-serif" font-size="12" font-weight="700">${escapeXml(initials)}</text>
</svg>`;

  return new Response(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
