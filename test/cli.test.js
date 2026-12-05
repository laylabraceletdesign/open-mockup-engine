'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const sharp = require('sharp');
const pkg = require('../package.json');
const { tmpDir, writeJson } = require('./helpers');

const BIN = path.join(__dirname, '..', 'bin', 'openmockup.js');
const EX = path.join(__dirname, '..', 'examples');

function run(args, cwd) {
  const r = spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

test('--help and --version', () => {
  const help = run(['--help']);
  assert.equal(help.code, 0);
  assert.match(help.out, /openmockup render/);
  const version = run(['--version']);
  assert.equal(version.code, 0);
  assert.equal(version.out.trim(), pkg.version);
  assert.equal(run([]).code, 2);
});

test('render with the bundled example writes the expected file', async () => {
  const dir = tmpDir();
  const out = path.join(dir, 'poster.webp');
  const r = run(['render', '-t', path.join(EX, 'templates', 'poster-frame.json'), '-a', path.join(EX, 'artwork', 'sunburst.png'), '-o', out, '--width', '800']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Wrote .*poster\.webp \(800x600 webp\)/);
  const meta = await sharp(out).metadata();
  assert.deepEqual([meta.format, meta.width, meta.height], ['webp', 800, 600]);
});

test('render without --out writes <artwork>--<template>.<format> in cwd', () => {
  const dir = tmpDir();
  const r = run(['render', '--template', path.join(EX, 'templates', 'tote-bag.json'), '--artwork', path.join(EX, 'artwork', 'mountains.png')], dir);
  assert.equal(r.code, 0, r.err);
  assert.ok(fs.existsSync(path.join(dir, 'mountains--tote-bag.png')));
});

test('batch over the examples folder', () => {
  const dir = tmpDir();
  const r = run(['batch', '-t', path.join(EX, 'templates'), '-a', path.join(EX, 'artwork'), '-o', dir, '--format', 'jpg', '--quality', '80']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Done: 4 succeeded, 0 failed/);
  assert.equal(fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).length, 4);
});

test('batch exits 1 when a job fails', () => {
  const dir = tmpDir();
  const art = path.join(dir, 'art');
  fs.mkdirSync(art);
  fs.copyFileSync(path.join(EX, 'artwork', 'sunburst.png'), path.join(art, 'good.png'));
  fs.writeFileSync(path.join(art, 'bad.png'), 'nope');
  const r = run(['batch', '-t', path.join(EX, 'templates', 'tote-bag.json'), '-a', art, '-o', path.join(dir, 'out')]);
  assert.equal(r.code, 1);
  assert.match(r.out, /1 succeeded, 1 failed/);
  assert.match(r.err, /FAIL/);
});

test('validate reports valid and invalid templates', () => {
  const dir = tmpDir();
  const bad = writeJson(path.join(dir, 'bad.json'), { background: 'x.png', output: { format: 'tiff' } });
  const ok = run(['validate', path.join(EX, 'templates', 'poster-frame.json')]);
  assert.equal(ok.code, 0);
  const r = run(['validate', bad]);
  assert.equal(r.code, 2);
  assert.match(r.err, /output.format must be one of/);
});

test('usage errors exit 2 with a message', () => {
  for (const args of [
    ['render'],
    ['render', '-t', 'a.json', '-a', 'b.png', '--quality', '500'],
    ['render', '-t', 'a.json', '-a', 'b.png', '--background', 'red'],
    ['render', '--bogus'],
    ['batch', '-t', 'x'],
    ['explode'],
  ]) {
    const r = run(args);
    assert.equal(r.code, 2, `${args.join(' ')} -> ${r.code} ${r.err}`);
    assert.match(r.err, /Error/);
  }
});

test('missing artwork file exits 1', () => {
  const r = run(['render', '-t', path.join(EX, 'templates', 'tote-bag.json'), '-a', 'no-such-file.png', '-o', path.join(tmpDir(), 'x.png')]);
  assert.equal(r.code, 1);
  assert.match(r.err, /Artwork not found/);
});
