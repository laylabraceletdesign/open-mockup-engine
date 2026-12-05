'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const sharp = require('sharp');

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'openmockup-test-'));
}

/** Write a solid-colour image. alpha 0..1 */
async function solid(file, width, height, { r, g, b, alpha = 1 }) {
  await sharp({ create: { width, height, channels: 4, background: { r, g, b, alpha } } }).png().toFile(file);
  return file;
}

/** Write an image that is transparent except for an opaque centered square. */
async function squareOnTransparent(file, size, inner, color) {
  const square = await sharp({ create: { width: inner, height: inner, channels: 4, background: { ...color, alpha: 1 } } })
    .png()
    .toBuffer();
  const off = Math.round((size - inner) / 2);
  await sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: square, left: off, top: off }])
    .png()
    .toFile(file);
  return file;
}

function writeJson(file, obj) {
  fs.writeFileSync(file, JSON.stringify(obj, null, 2));
  return file;
}

/** Read a pixel as [r, g, b, a] from an encoded image buffer or file. */
async function pixelReader(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return {
    info,
    at(x, y) {
      const i = (y * info.width + x) * 4;
      return [data[i], data[i + 1], data[i + 2], data[i + 3]];
    },
  };
}

function near(actual, expected, tol = 3) {
  return actual.every((v, i) => Math.abs(v - expected[i]) <= tol);
}

module.exports = { tmpDir, solid, squareOnTransparent, writeJson, pixelReader, near };
