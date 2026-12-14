import { NextResponse, type NextRequest } from "next/server";

/* The Medicules logo in any brand colour: /brand-icon.svg?c=7c3aed (hex, no #).
   Used for the browser-tab icon when someone picks their own colour, and for each online store's icon. */

const DEFAULT = "#10AE10";
const LOGO = "<svg width=\"512\" height=\"512\" viewBox=\"0 0 512 512\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n<rect width=\"512\" height=\"512\" rx=\"64\" fill=\"__COLOR__\"/>\n<path d=\"M131.584 146.797C153.443 125.37 188.534 125.721 209.961 147.58L261.335 199.991L182.174 277.585L130.801 225.174C109.374 203.315 109.724 168.224 131.584 146.797Z\" fill=\"white\"/>\n<path d=\"M379.752 146.797C357.893 125.37 322.802 125.721 301.375 147.58L250.001 199.991L329.162 277.585L380.535 225.174C401.962 203.315 401.612 168.224 379.752 146.797Z\" fill=\"white\"/>\n<path d=\"M340.436 404.812C371.045 404.812 395.859 379.998 395.859 349.389V275.998H285.012V349.389C285.012 379.998 309.826 404.812 340.436 404.812Z\" fill=\"white\"/>\n<path d=\"M170.951 403.965C201.561 403.965 226.375 379.151 226.375 348.541V275.151H115.527L115.527 348.541C115.527 379.151 140.342 403.965 170.951 403.965Z\" fill=\"white\"/>\n</svg>";

export function GET(req: NextRequest) {
  const raw = (req.nextUrl.searchParams.get("c") ?? "").replace(/^#/, "");
  const color = /^[0-9a-fA-F]{6}$/.test(raw) ? `#${raw}` : DEFAULT;
  return new NextResponse(LOGO.replace("__COLOR__", color), {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
