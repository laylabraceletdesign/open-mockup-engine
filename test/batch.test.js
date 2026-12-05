'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { runBatch, collectFiles } = require('../src');
const { tmpDir, solid, squareOnTransparent, writeJson } = require('./helpers');

async function fixture() {
  const dir = tmpDir();
  const tpl = path.join(dir, 'templates');
  const art = path.join(dir, 'art');
  fs.mkdirSync(tpl);
  fs.mkdirSync(art);
  await solid(path.join(tpl, 'bg.png'), 300, 200, { r: 240, g: 240, b: 240 });
  writeJson(path.join(tpl, 'card.json'), { background: 'bg.png', output: { format: 'png' } });
  writeJson(path.join(tpl, 'thumb.json'), { background: 'bg.png', output: { format: 'jpg', width: 150 } });
  await squareOnTransparent(path.join(art, 'one.png'), 80, 40, { r: 255, g: 0, b: 0 });
  await squareOnTransparent(path.join(art, 'two.png'), 80, 40, { r: 0, g: 0, b: 255 });
  await solid(path.join(art, 'three.webp'), 50, 50, { r: 0, g: 255, b: 0 });
  fs.writeFileSync(path.join(art, 'readme.txt'), 'ignored: not an image extension');
  return { dir, tpl, art, out: path.join(dir, 'out') };
}

test('collectFiles expands folders and filters by extension', async () => {
  const { tpl, art } = await fixture();
  assert.equal(collectFiles([tpl], ['.json']).length, 2);
  assert.deepEqual(
    collectFiles([art], ['.png', '.webp']).map((f) => path.basename(f)),
    ['one.png', 'three.webp', 'two.png']
  );
  assert.throws(() => collectFiles(['/definitely/not/here'], ['.png']), /Path not found/);
});

test('batch renders every artwork x template combination', async () => {
  const { tpl, art, out } = await fixture();
  const seen = [];
  const results = await runBatch({ templates: [tpl], artworks: [art], outDir: out, concurrency: 3, onResult: (r) => seen.push(r) });
  assert.equal(results.length, 6);
  assert.equal(seen.length, 6);
  assert.ok(results.every((r) => r.ok), JSON.stringify(results.filter((r) => !r.ok)));
  const files = fs.readdirSync(out).sort();
  assert.deepEqual(files, [
    'one--card.png', 'one--thumb.jpg', 'three--card.png', 'three--thumb.jpg', 'two--card.png', 'two--thumb.jpg',
  ]);
  const thumb = await sharp(path.join(out, 'one--thumb.jpg')).metadata();
  assert.deepEqual([thumb.format, thumb.width, thumb.height], ['jpeg', 150, 100]);
  const card = await sharp(path.join(out, 'one--card.png')).metadata();
  assert.deepEqual([card.format, card.width, card.height], ['png', 300, 200]);
});

test('batch overrides apply to every job', async () => {
  const { tpl, art, out } = await fixture();
  const results = await runBatch({ templates: [tpl], artworks: [art], outDir: out, overrides: { format: 'webp', width: 60 } });
  assert.ok(results.every((r) => r.ok && r.output.endsWith('.webp')));
  for (const r of results) assert.equal((await sharp(r.output).metadata()).width, 60);
});

test('one broken artwork does not stop the batch', async () => {
  const { tpl, art, out } = await fixture();
  fs.writeFileSync(path.join(art, 'broken.png'), 'not really a png');
  const results = await runBatch({ templates: [tpl], artworks: [art], outDir: out });
  const failed = results.filter((r) => !r.ok);
  assert.equal(results.length, 8);
  assert.equal(failed.length, 2);
  assert.ok(failed.every((r) => r.artwork.endsWith('broken.png') && /could not be read/.test(r.error)));
});

test('batch fails fast on an invalid template or empty inputs', async () => {
  const { dir, tpl, art, out } = await fixture();
  writeJson(path.join(tpl, 'bad.json'), { background: 'bg.png', placement: { fit: 'squash' } });
  await assert.rejects(runBatch({ templates: [tpl], artworks: [art], outDir: out }), /placement.fit/);
  const empty = path.join(dir, 'empty');
  fs.mkdirSync(empty);
  await assert.rejects(runBatch({ templates: [empty], artworks: [art], outDir: out }), /No template/);
  await assert.rejects(runBatch({ templates: [path.join(tpl, 'card.json')], artworks: [empty], outDir: out }), /No artwork/);
  await assert.rejects(runBatch({ templates: [tpl], artworks: [art] }), /outDir is required/);
});

test('duplicate output names get a numeric suffix instead of overwriting', async () => {
  const { dir, tpl, out } = await fixture();
  const a = path.join(dir, 'a');
  const b = path.join(dir, 'b');
  fs.mkdirSync(a);
  fs.mkdirSync(b);
  await solid(path.join(a, 'logo.png'), 20, 20, { r: 1, g: 2, b: 3 });
  await solid(path.join(b, 'logo.png'), 20, 20, { r: 3, g: 2, b: 1 });
  const results = await runBatch({ templates: [path.join(tpl, 'card.json')], artworks: [a, b], outDir: out });
  assert.deepEqual(results.map((r) => path.basename(r.output)), ['logo--card.png', 'logo--card-2.png']);
});
