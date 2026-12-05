'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { loadTemplate, renderMockup, renderMockupToFile } = require('../src');
const { tmpDir, solid, squareOnTransparent, writeJson, pixelReader, near } = require('./helpers');

const BLUE = { r: 20, g: 60, b: 200 };
const RED = { r: 220, g: 30, b: 30 };
const GREY = { r: 200, g: 200, b: 200 };

async function setup(templateExtra = {}) {
  const dir = tmpDir();
  await solid(path.join(dir, 'bg.png'), 400, 300, GREY);
  // 100x100 transparent artwork with a 50x50 opaque red square in the middle
  const art = await squareOnTransparent(path.join(dir, 'art.png'), 100, 50, RED);
  const tplFile = writeJson(path.join(dir, 't.json'), {
    background: 'bg.png',
    placement: { area: { x: 100, y: 50, width: 200, height: 200 } },
    ...templateExtra,
  });
  return { dir, art, template: loadTemplate(tplFile) };
}

test('output keeps background dimensions by default', async () => {
  const { template, art } = await setup();
  const r = await renderMockup(template, art);
  const meta = await sharp(r.buffer).metadata();
  assert.equal(meta.format, 'png');
  assert.deepEqual([meta.width, meta.height, r.width, r.height], [400, 300, 400, 300]);
});

test('artwork is scaled and centered in the placement area', async () => {
  const { template, art } = await setup();
  const r = await renderMockup(template, art);
  assert.deepEqual([r.placement.width, r.placement.height, r.placement.left, r.placement.top], [200, 200, 100, 50]);
  const px = await pixelReader(r.buffer);
  // The red square is 50% of the artwork -> 100x100 centered at (200,150): x 150..249, y 100..199
  assert.ok(near(px.at(200, 150), [220, 30, 30, 255]), `center ${px.at(200, 150)}`);
  // Sample a few px inside the edges: lanczos3 resampling softens the outermost pixels.
  assert.ok(near(px.at(155, 105), [220, 30, 30, 255]), 'inside top-left of square');
  assert.ok(near(px.at(244, 194), [220, 30, 30, 255]), 'inside bottom-right of square');
  assert.ok(near(px.at(144, 150), [200, 200, 200, 255]), 'just left of square is background');
  // Transparent artwork pixels must show the background, not black/white
  assert.ok(near(px.at(140, 150), [200, 200, 200, 255]), `transparent artwork area ${px.at(140, 150)}`);
  assert.ok(near(px.at(10, 10), [200, 200, 200, 255]), 'outside area untouched');
});

test('percentage areas and right/bottom alignment place artwork correctly', async () => {
  const { template, art } = await setup({
    placement: { area: { x: '50%', y: '0%', width: '50%', height: '100%' }, alignY: 'bottom', scale: 0.5 },
  });
  const r = await renderMockup(template, art);
  // area 200,0 200x300; scale 0.5 -> box 100x150 -> art 100x100; centered x: 200+50=250, bottom: 300-100=200
  assert.deepEqual([r.placement.left, r.placement.top, r.placement.width], [250, 200, 100]);
  const px = await pixelReader(r.buffer);
  assert.ok(near(px.at(300, 250), [220, 30, 30, 255]));
  assert.ok(near(px.at(300, 150), [200, 200, 200, 255]));
});

test('transparency is preserved in PNG and WebP output', async () => {
  const dir = tmpDir();
  // Fully transparent background, like a product cut-out
  await solid(path.join(dir, 'bg.png'), 200, 200, { r: 0, g: 0, b: 0, alpha: 0 });
  const art = await squareOnTransparent(path.join(dir, 'art.png'), 100, 50, BLUE);
  for (const format of ['png', 'webp']) {
    const t = loadTemplate(writeJson(path.join(dir, `t-${format}.json`), { background: 'bg.png', output: { format } }));
    const r = await renderMockup(t, art);
    const meta = await sharp(r.buffer).metadata();
    assert.equal(meta.format, format);
    assert.equal(meta.hasAlpha, true, `${format} lost alpha`);
    const px = await pixelReader(r.buffer);
    assert.equal(px.at(5, 5)[3], 0, `${format} corner should stay transparent`);
    assert.equal(px.at(100, 100)[3], 255, `${format} artwork should be opaque`);
  }
});

test('semi-transparent artwork edges are blended, not hard-cut', async () => {
  const dir = tmpDir();
  await solid(path.join(dir, 'bg.png'), 100, 100, { r: 0, g: 0, b: 0 });
  await solid(path.join(dir, 'art.png'), 100, 100, { r: 255, g: 255, b: 255, alpha: 0.5 });
  const t = loadTemplate(writeJson(path.join(dir, 't.json'), { background: 'bg.png' }));
  const px = await pixelReader((await renderMockup(t, path.join(dir, 'art.png'))).buffer);
  const [r] = px.at(50, 50);
  assert.ok(r > 110 && r < 145, `expected ~50% white over black, got ${r}`);
});

test('JPG output flattens onto the configured background colour', async () => {
  const dir = tmpDir();
  await solid(path.join(dir, 'bg.png'), 100, 100, { r: 0, g: 0, b: 0, alpha: 0 });
  await solid(path.join(dir, 'art.png'), 10, 10, { r: 0, g: 0, b: 0, alpha: 0 });
  const t = loadTemplate(writeJson(path.join(dir, 't.json'), { background: 'bg.png', output: { format: 'jpg', background: '#00ff00' } }));
  const r = await renderMockup(t, path.join(dir, 'art.png'));
  const meta = await sharp(r.buffer).metadata();
  assert.equal(meta.format, 'jpeg');
  assert.equal(meta.hasAlpha, false);
  const px = await pixelReader(r.buffer);
  assert.ok(near(px.at(50, 50), [0, 255, 0, 255], 8), `got ${px.at(50, 50)}`);
});

test('output width/height resize keeps aspect ratio', async () => {
  const { template, art } = await setup();
  const w = await renderMockup(template, art, { width: 200 });
  assert.deepEqual([w.width, w.height], [200, 150]);
  const box = await renderMockup(template, art, { width: 1000, height: 150 });
  assert.deepEqual([box.width, box.height], [200, 150]);
  const meta = await sharp(box.buffer).metadata();
  assert.deepEqual([meta.width, meta.height], [200, 150]);
});

test('format and quality overrides are applied', async () => {
  const { template, art } = await setup();
  for (const [format, sharpName] of [['jpg', 'jpeg'], ['jpeg', 'jpeg'], ['webp', 'webp'], ['png', 'png']]) {
    const r = await renderMockup(template, art, { format });
    assert.equal((await sharp(r.buffer).metadata()).format, sharpName);
  }
  const lo = await renderMockup(template, art, { format: 'jpg', quality: 10 });
  const hi = await renderMockup(template, art, { format: 'jpg', quality: 100 });
  assert.ok(lo.buffer.length < hi.buffer.length);
  await assert.rejects(renderMockup(template, art, { format: 'bmp' }), /Unsupported output format/);
});

test('cover mode is clipped to the placement area', async () => {
  const dir = tmpDir();
  await solid(path.join(dir, 'bg.png'), 300, 300, GREY);
  await solid(path.join(dir, 'art.png'), 100, 300, BLUE); // tall artwork
  const t = loadTemplate(
    writeJson(path.join(dir, 't.json'), { background: 'bg.png', placement: { area: { x: 100, y: 100, width: 100, height: 100 }, fit: 'cover' } })
  );
  const px = await pixelReader((await renderMockup(t, path.join(dir, 'art.png'))).buffer);
  assert.ok(near(px.at(150, 150), [20, 60, 200, 255]));
  assert.ok(near(px.at(150, 99), [200, 200, 200, 255]), 'must not draw above area');
  assert.ok(near(px.at(150, 200), [200, 200, 200, 255]), 'must not draw below area');
});

test('overlay is drawn on top of the artwork', async () => {
  const dir = tmpDir();
  await solid(path.join(dir, 'bg.png'), 100, 100, GREY);
  await solid(path.join(dir, 'art.png'), 100, 100, RED);
  // Overlay: opaque black frame 10px, transparent window
  const win = await sharp({ create: { width: 80, height: 80, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } } }).png().toBuffer();
  await sharp({ create: { width: 100, height: 100, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 1 } } })
    .composite([{ input: win, left: 10, top: 10, blend: 'dest-out' }])
    .png()
    .toFile(path.join(dir, 'ov.png'));
  const t = loadTemplate(writeJson(path.join(dir, 't.json'), { background: 'bg.png', overlay: 'ov.png' }));
  const px = await pixelReader((await renderMockup(t, path.join(dir, 'art.png'))).buffer);
  assert.ok(near(px.at(2, 2), [0, 0, 0, 255]), `frame ${px.at(2, 2)}`);
  assert.ok(near(px.at(50, 50), [220, 30, 30, 255]), `window ${px.at(50, 50)}`);
});

test('multiply blend darkens toward the product colour', async () => {
  const dir = tmpDir();
  await solid(path.join(dir, 'bg.png'), 50, 50, { r: 128, g: 128, b: 128 });
  await solid(path.join(dir, 'art.png'), 50, 50, { r: 255, g: 0, b: 255 });
  const t = loadTemplate(writeJson(path.join(dir, 't.json'), { background: 'bg.png', placement: { blend: 'multiply' } }));
  const px = await pixelReader((await renderMockup(t, path.join(dir, 'art.png'))).buffer);
  assert.ok(near(px.at(25, 25), [128, 0, 128, 255], 4), `got ${px.at(25, 25)}`);
});

test('renderMockupToFile creates folders and writes the file', async () => {
  const { dir, template, art } = await setup();
  const out = path.join(dir, 'nested', 'deeper', 'm.png');
  const r = await renderMockupToFile(template, art, out);
  assert.equal(r.output, out);
  assert.ok(fs.statSync(out).size > 0);
});

test('invalid inputs produce clear errors', async () => {
  const { dir, template, art } = await setup();
  await assert.rejects(renderMockup(template, path.join(dir, 'missing.png')), /Artwork not found/);
  const notImage = path.join(dir, 'notes.png');
  fs.writeFileSync(notImage, 'this is not an image');
  await assert.rejects(renderMockup(template, notImage), /Artwork could not be read as an image/);

  const noBg = loadTemplate(writeJson(path.join(dir, 'nobg.json'), { background: 'gone.png' }));
  await assert.rejects(renderMockup(noBg, art), /Template background not found/);

  const outside = loadTemplate(writeJson(path.join(dir, 'out.json'), { background: 'bg.png', placement: { area: { x: 350, width: 100 } } }));
  await assert.rejects(renderMockup(outside, art), /outside the background/);

  const noOverlay = loadTemplate(writeJson(path.join(dir, 'noov.json'), { background: 'bg.png', overlay: 'nope.png' }));
  await assert.rejects(renderMockup(noOverlay, art), /Template overlay not found/);
});
