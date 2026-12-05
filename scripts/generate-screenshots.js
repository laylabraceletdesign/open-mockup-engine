'use strict';
// Builds the README before/after images from the bundled examples using the
// engine itself: [artwork on checkerboard] [blank template] -> [result].

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { loadTemplate, renderMockup } = require('../src');

const ex = path.join(__dirname, '..', 'examples');
const outDir = path.join(__dirname, '..', 'docs', 'images');
const H = 480;

async function checker(w, h) {
  const s = 24;
  const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><pattern id="c" width="${s * 2}" height="${s * 2}" patternUnits="userSpaceOnUse"><rect width="${s * 2}" height="${s * 2}" fill="#fff"/><rect width="${s}" height="${s}" fill="#e6e6e6"/><rect x="${s}" y="${s}" width="${s}" height="${s}" fill="#e6e6e6"/></pattern></defs><rect width="100%" height="100%" fill="url(#c)"/></svg>`;
  return sharp(Buffer.from(tile)).png().toBuffer();
}

async function panel(input) {
  return sharp(input).resize({ height: H }).png().toBuffer({ resolveWithObject: true });
}

async function arrow() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="${H}"><path d="M18 ${H / 2 - 4} h30 v-14 l22 18 l-22 18 v-14 h-30 z" fill="#555"/></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer({ resolveWithObject: true });
}

async function build(templateFile, artworkFile, name) {
  const t = loadTemplate(path.join(ex, 'templates', templateFile));
  const artPath = path.join(ex, 'artwork', artworkFile);
  const artMeta = await sharp(artPath).metadata();
  const artOnChecker = await sharp(await checker(artMeta.width, artMeta.height)).composite([{ input: artPath }]).png().toBuffer();

  // blank template = background + overlay without artwork
  const blankLayers = t.overlay ? [{ input: await sharp(t.overlay).png().toBuffer() }] : [];
  const blank = await sharp(t.background).composite(blankLayers).png().toBuffer();
  const result = (await renderMockup(t, artPath, { format: 'png' })).buffer;

  const parts = [await panel(artOnChecker), await panel(blank), await arrow(), await panel(result)];
  const gap = 20;
  const width = parts.reduce((s, p) => s + p.info.width, 0) + gap * (parts.length - 1);
  let x = 0;
  const layers = parts.map((p) => {
    const l = { input: p.data, left: x, top: 0 };
    x += p.info.width + gap;
    return l;
  });
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, name);
  await sharp({ create: { width, height: H, channels: 3, background: '#ffffff' } }).composite(layers).jpeg({ quality: 85 }).toFile(file);
  console.log(`Wrote ${file}`);
}

(async () => {
  await build('poster-frame.json', 'mountains.png', 'before-after-poster.jpg');
  await build('tote-bag.json', 'sunburst.png', 'before-after-tote.jpg');
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
