'use strict';

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { resolveArea, computePlacement } = require('./placement');
const { FORMATS, normaliseFormat } = require('./template');

function assertFile(file, label) {
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    throw new Error(`${label} not found: ${file}`);
  }
}

async function decode(file, label) {
  try {
    // rotate() applies EXIF orientation so phone photos are placed upright.
    return await sharp(file).rotate().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  } catch (err) {
    throw new Error(`${label} could not be read as an image (${file}): ${err.message}`);
  }
}

/**
 * Merge CLI/API overrides into a loaded template's output settings.
 */
function resolveOutput(template, overrides = {}) {
  const out = { ...template.output };
  for (const k of ['format', 'quality', 'width', 'height', 'background']) {
    if (overrides[k] !== undefined && overrides[k] !== null) out[k] = overrides[k];
  }
  out.format = normaliseFormat(out.format);
  if (!FORMATS.includes(out.format)) throw new Error(`Unsupported output format "${out.format}"`);
  return out;
}

/**
 * Render one mockup. Returns { buffer, format, width, height, placement }.
 * @param {object} template - result of loadTemplate()
 * @param {string} artworkPath - artwork image (transparent PNG recommended)
 * @param {object} [overrides] - output overrides: format, quality, width, height, background
 */
async function renderMockup(template, artworkPath, overrides = {}) {
  assertFile(template.background, 'Template background');
  assertFile(artworkPath, 'Artwork');
  if (template.overlay) assertFile(template.overlay, 'Template overlay');
  const output = resolveOutput(template, overrides);

  const bg = await decode(template.background, 'Template background');
  const art = await decode(artworkPath, 'Artwork');
  const bgW = bg.info.width;
  const bgH = bg.info.height;

  const area = resolveArea(template.placement.area, bgW, bgH);
  const placement = computePlacement({
    ...template.placement,
    area, // resolved pixels; must come after the spread, which holds the raw template value
    artWidth: art.info.width,
    artHeight: art.info.height,
  });

  const composites = [];
  if (placement.visible) {
    const v = placement.visible;
    const resized = await sharp(art.data, { raw: art.info })
      .resize(placement.width, placement.height, { fit: 'fill', kernel: 'lanczos3' })
      .raw()
      .toBuffer({ resolveWithObject: true });
    const clipped = await sharp(resized.data, { raw: resized.info })
      .extract({ left: v.cropLeft, top: v.cropTop, width: v.width, height: v.height })
      .png()
      .toBuffer();
    composites.push({ input: clipped, left: v.left, top: v.top, blend: template.placement.blend });
  }
  if (template.overlay) {
    const overlay = await sharp(template.overlay)
      .rotate()
      .resize(bgW, bgH, { fit: 'fill' })
      .ensureAlpha()
      .png()
      .toBuffer();
    composites.push({ input: overlay, left: 0, top: 0, blend: 'over' });
  }

  const composed = await sharp(bg.data, { raw: bg.info })
    .composite(composites)
    .raw()
    .toBuffer({ resolveWithObject: true });

  let pipeline = sharp(composed.data, { raw: composed.info });
  if (output.width || output.height) {
    // Never distorts: the result fits inside width x height, keeping aspect ratio.
    pipeline = pipeline.resize(output.width || null, output.height || null, { fit: 'inside', kernel: 'lanczos3' });
  }
  if (output.format === 'jpg') {
    pipeline = pipeline.flatten({ background: output.background }).jpeg({ quality: output.quality });
  } else if (output.format === 'webp') {
    pipeline = pipeline.webp({ quality: output.quality, alphaQuality: 100 });
  } else {
    pipeline = pipeline.png();
  }
  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
  return { buffer: data, format: output.format, width: info.width, height: info.height, area, placement };
}

/** Render a mockup and write it to `outputPath` (folders are created). */
async function renderMockupToFile(template, artworkPath, outputPath, overrides = {}) {
  const result = await renderMockup(template, artworkPath, overrides);
  fs.mkdirSync(path.dirname(path.resolve(outputPath)), { recursive: true });
  fs.writeFileSync(outputPath, result.buffer);
  return { ...result, output: path.resolve(outputPath) };
}

module.exports = { renderMockup, renderMockupToFile, resolveOutput };
