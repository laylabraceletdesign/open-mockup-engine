'use strict';
// Generates the example template backgrounds, overlays and artwork used in
// the README and tests. Everything is drawn from SVG here, so the images are
// original to this project and released under the project's MIT license.

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const root = path.join(__dirname, '..', 'examples');
const tplDir = path.join(root, 'templates');
const artDir = path.join(root, 'artwork');

function svgToPng(svg, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(file);
}

// Poster frame on a wall: 1600x1200. Frame outer 680x860 at (460,170).
const frame = { x: 460, y: 170, w: 680, h: 860, border: 40 };
const win = { x: frame.x + frame.border, y: frame.y + frame.border, w: frame.w - 2 * frame.border, h: frame.h - 2 * frame.border };

const wallSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200">
  <defs>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e9e4dc"/><stop offset="1" stop-color="#d8d1c6"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="18"/>
    </filter>
  </defs>
  <rect width="1600" height="1200" fill="url(#wall)"/>
  <rect y="1080" width="1600" height="120" fill="#b89f82"/>
  <rect y="1074" width="1600" height="10" fill="#f4f1ec"/>
  <rect x="${frame.x + 14}" y="${frame.y + 26}" width="${frame.w}" height="${frame.h}" fill="#000" opacity="0.28" filter="url(#shadow)"/>
  <rect x="${win.x}" y="${win.y}" width="${win.w}" height="${win.h}" fill="#fbfaf7"/>
</svg>`;

const frameOverlaySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200">
  <defs>
    <linearGradient id="wood" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3b3029"/><stop offset="1" stop-color="#211a16"/>
    </linearGradient>
    <linearGradient id="glare" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.16"/>
      <stop offset="0.45" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <mask id="hole">
      <rect width="1600" height="1200" fill="#fff"/>
      <rect x="${win.x}" y="${win.y}" width="${win.w}" height="${win.h}" fill="#000"/>
    </mask>
  </defs>
  <rect x="${frame.x}" y="${frame.y}" width="${frame.w}" height="${frame.h}" fill="url(#wood)" mask="url(#hole)"/>
  <rect x="${win.x}" y="${win.y}" width="${win.w}" height="${win.h}" fill="none" stroke="#000" stroke-opacity="0.35" stroke-width="3"/>
  <rect x="${win.x}" y="${win.y}" width="${win.w}" height="${win.h}" fill="url(#glare)"/>
</svg>`;

// Tote bag: 1200x1200, print area on the bag front.
const toteSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200">
  <defs>
    <pattern id="weave" width="6" height="6" patternUnits="userSpaceOnUse">
      <rect width="6" height="6" fill="#ece3d1"/>
      <rect width="6" height="1" fill="#ddd2bd"/>
      <rect width="1" height="6" fill="#e3d9c6"/>
    </pattern>
    <linearGradient id="shade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#000" stop-opacity="0.10"/>
      <stop offset="0.5" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.12"/>
    </linearGradient>
    <filter id="soft"><feGaussianBlur stdDeviation="14"/></filter>
  </defs>
  <rect width="1200" height="1200" fill="#9fb4ad"/>
  <ellipse cx="600" cy="1085" rx="360" ry="34" fill="#000" opacity="0.22" filter="url(#soft)"/>
  <path d="M440 330 C440 150 760 150 760 330" fill="none" stroke="#e0d5c0" stroke-width="34"/>
  <path d="M440 330 C440 150 760 150 760 330" fill="none" stroke="#000" stroke-opacity="0.08" stroke-width="34"/>
  <path d="M290 330 L910 330 L940 1070 L260 1070 Z" fill="url(#weave)"/>
  <path d="M290 330 L910 330 L940 1070 L260 1070 Z" fill="url(#shade)"/>
  <rect x="290" y="330" width="620" height="22" fill="#000" opacity="0.06"/>
</svg>`;

// Artwork 1: sunburst badge, transparent background, 1000x1000.
const rays = Array.from({ length: 16 }, (_, i) => {
  const a = (i * Math.PI) / 8;
  const x1 = 500 + Math.cos(a) * 250;
  const y1 = 500 + Math.sin(a) * 250;
  const x2 = 500 + Math.cos(a) * 470;
  const y2 = 500 + Math.sin(a) * 470;
  return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#e8743b" stroke-width="34" stroke-linecap="round"/>`;
}).join('');
const sunSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000">
  ${rays}
  <circle cx="500" cy="500" r="210" fill="#f2b134"/>
  <circle cx="500" cy="500" r="150" fill="none" stroke="#c4462d" stroke-width="18"/>
  <circle cx="500" cy="500" r="70" fill="#c4462d"/>
</svg>`;

// Artwork 2: mountain landscape, transparent background, 1200x800 (landscape aspect).
const mountainSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800">
  <circle cx="860" cy="250" r="120" fill="#f0c75e"/>
  <path d="M0 800 L330 260 L520 520 L700 330 L1200 800 Z" fill="#2f5d62"/>
  <path d="M330 260 L410 390 L360 370 L300 410 Z" fill="#f2efe9"/>
  <path d="M700 330 L760 420 L715 405 L660 440 Z" fill="#f2efe9"/>
  <path d="M0 800 L240 560 L450 700 L700 520 L1200 800 Z" fill="#5e8b7e"/>
</svg>`;

async function main() {
  await svgToPng(wallSvg, path.join(tplDir, 'poster-frame-background.png'));
  await svgToPng(frameOverlaySvg, path.join(tplDir, 'poster-frame-overlay.png'));
  await svgToPng(toteSvg, path.join(tplDir, 'tote-bag-background.png'));
  await svgToPng(sunSvg, path.join(artDir, 'sunburst.png'));
  await svgToPng(mountainSvg, path.join(artDir, 'mountains.png'));
  console.log(`Example images written to ${root}`);
  console.log(`Poster window area: x=${win.x} y=${win.y} width=${win.w} height=${win.h}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
