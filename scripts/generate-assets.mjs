import fs from "node:fs";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";

const outDir = path.join(process.cwd(), "assets", "images");
fs.mkdirSync(outDir, { recursive: true });

// Modern Minangkabau Gonjong + Open Book + AI Biometric Scanner Emblem SVG
const buildLogoSvg = ({ withBackground = true, size = 1024 } = {}) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512" fill="none">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#065F46"/>
      <stop offset="100%" stop-color="#043D2D"/>
    </linearGradient>
    <linearGradient id="goldGrad" x1="96" y1="90" x2="416" y2="260" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#F59E0B"/>
      <stop offset="50%" stop-color="#D97706"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
    <linearGradient id="scanGrad" x1="120" y1="256" x2="392" y2="256" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.1"/>
      <stop offset="50%" stop-color="#FBBF24" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#F59E0B" stop-opacity="0.1"/>
    </linearGradient>
    <linearGradient id="bookPageLeft" x1="130" y1="260" x2="256" y2="390" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#E2E8F0"/>
    </linearGradient>
    <linearGradient id="bookPageRight" x1="256" y1="260" x2="382" y2="390" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#F8FAFC"/>
      <stop offset="100%" stop-color="#CBD5E1"/>
    </linearGradient>
  </defs>

  ${
    withBackground
      ? `<rect x="16" y="16" width="480" height="480" rx="112" fill="url(#bgGrad)"/>
         <rect x="28" y="28" width="456" height="456" rx="100" stroke="#D97706" stroke-opacity="0.28" stroke-width="3"/>`
      : ""
  }

  <!-- Subtle Songket geometric diamond motif behind emblem -->
  <path d="M256 64 L448 256 L256 448 L64 256 Z" stroke="#D97706" stroke-opacity="0.18" stroke-width="2.5" fill="none"/>

  <!-- AI Biometric Scanner Corner Brackets -->
  <g stroke="#FBBF24" stroke-width="11" stroke-linecap="round" stroke-linejoin="round">
    <path d="M110 172 V124 C110 114 118 106 128 106 H176"/>
    <path d="M336 106 H384 C394 106 402 114 402 124 V172"/>
    <path d="M110 340 V388 C110 398 118 406 128 406 H176"/>
    <path d="M336 406 H384 C394 406 402 398 402 388 V340"/>
  </g>

  <!-- Sweeping Minangkabau Gonjong Roof Silhouette (Twin + Central Spire) -->
  <path d="M126 248
           C142 206, 152 152, 162 112
           C178 164, 206 196, 256 202
           C306 196, 334 164, 350 112
           C360 152, 370 206, 386 248
           C340 236, 298 232, 256 238
           C214 232, 172 236, 126 248 Z"
        fill="url(#goldGrad)"/>

  <!-- Central Gonjong Spire Accent -->
  <path d="M256 98
           C264 148, 282 184, 310 214
           C276 208, 236 208, 202 214
           C230 184, 248 148, 256 98 Z"
        fill="#FEF3C7" fill-opacity="0.95"/>

  <!-- Marawa Cultural Accent Band -->
  <path d="M156 246 Q256 226 356 246 L346 260 Q256 244 166 260 Z" fill="#7F1D1D"/>

  <!-- AI Scan Beam Line -->
  <rect x="116" y="264" width="280" height="4" rx="2" fill="url(#scanGrad)"/>
  <circle cx="256" cy="266" r="5.5" fill="#FDE68A"/>

  <!-- Open Book (Knowledge & Digital Classroom) -->
  <g>
    <!-- Book Cover / Base -->
    <path d="M138 286 L256 306 L374 286 L374 374 L256 392 L138 374 Z" fill="#0F172A" fill-opacity="0.35"/>
    <!-- Left Page -->
    <path d="M144 274 C184 274, 224 282, 254 298 V380 C222 366, 184 360, 144 360 Z" fill="url(#bookPageLeft)"/>
    <!-- Right Page -->
    <path d="M368 274 C328 274, 288 282, 258 298 V380 C290 366, 328 360, 368 360 Z" fill="url(#bookPageRight)"/>
    <!-- Center Spine -->
    <rect x="252" y="296" width="8" height="86" rx="4" fill="#065F46"/>
    <!-- Marawa Bookmark Ribbon -->
    <path d="M276 292 L292 287 V354 L284 345 L276 354 Z" fill="#DC2626"/>
    <!-- Page Text Lines (Left) -->
    <line x1="166" y1="300" x2="232" y2="308" stroke="#065F46" stroke-opacity="0.45" stroke-width="5" stroke-linecap="round"/>
    <line x1="166" y1="319" x2="232" y2="327" stroke="#065F46" stroke-opacity="0.35" stroke-width="5" stroke-linecap="round"/>
    <line x1="166" y1="338" x2="220" y2="344" stroke="#065F46" stroke-opacity="0.25" stroke-width="5" stroke-linecap="round"/>
    <!-- Page Text Lines (Right) -->
    <line x1="346" y1="300" x2="302" y2="306" stroke="#065F46" stroke-opacity="0.45" stroke-width="5" stroke-linecap="round"/>
    <line x1="346" y1="319" x2="302" y2="325" stroke="#065F46" stroke-opacity="0.35" stroke-width="5" stroke-linecap="round"/>
    <line x1="346" y1="338" x2="308" y2="343" stroke="#065F46" stroke-opacity="0.25" stroke-width="5" stroke-linecap="round"/>
  </g>
</svg>
`.trim();

function writePng(svgString, filename, width) {
  const resvg = new Resvg(svgString, {
    fitTo: { mode: "width", value: width },
  });
  const pngBuffer = resvg.render().asPng();
  fs.writeFileSync(path.join(outDir, filename), pngBuffer);
  console.log(`Generated ${filename} (${width}x${width})`);
}

const fullSvg = buildLogoSvg({ withBackground: true, size: 1024 });
const adaptiveForegroundSvg = buildLogoSvg({ withBackground: false, size: 1024 });

fs.writeFileSync(path.join(outDir, "logo-edukoto.svg"), fullSvg, "utf8");
writePng(fullSvg, "logo-edukoto.png", 1024);
writePng(fullSvg, "icon.png", 1024);
writePng(adaptiveForegroundSvg, "adaptive-icon.png", 1024);
writePng(adaptiveForegroundSvg, "splash-icon.png", 512);
writePng(fullSvg, "favicon.png", 64);
