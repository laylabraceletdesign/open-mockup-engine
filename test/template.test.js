'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadTemplate, validateTemplate, TemplateError } = require('../src/template');
const { tmpDir, writeJson } = require('./helpers');

test('minimal template is valid and gets defaults', () => {
  const dir = tmpDir();
  const file = writeJson(path.join(dir, 'mug.json'), { background: 'bg.png' });
  const t = loadTemplate(file);
  assert.equal(t.id, 'mug');
  assert.equal(t.name, 'mug');
  assert.equal(t.background, path.join(dir, 'bg.png'));
  assert.equal(t.overlay, null);
  assert.deepEqual(t.placement, {
    area: null, fit: 'contain', scale: 1, alignX: 'center', alignY: 'center', offsetX: 0, offsetY: 0, blend: 'over',
  });
  assert.deepEqual(t.output, { format: 'png', quality: 90, width: null, height: null, background: '#ffffff' });
});

test('paths resolve relative to the template file and jpeg normalises to jpg', () => {
  const dir = tmpDir();
  fs.mkdirSync(path.join(dir, 'sub'));
  const file = writeJson(path.join(dir, 'sub', 't.json'), {
    background: '../img/bg.png',
    overlay: 'ov.png',
    output: { format: 'jpeg' },
  });
  const t = loadTemplate(file);
  assert.equal(t.background, path.join(dir, 'img', 'bg.png'));
  assert.equal(t.overlay, path.join(dir, 'sub', 'ov.png'));
  assert.equal(t.output.format, 'jpg');
});

test('UTF-8 BOM is accepted (common on Windows editors)', () => {
  const dir = tmpDir();
  const file = path.join(dir, 'bom.json');
  fs.writeFileSync(file, '﻿' + JSON.stringify({ background: 'a.png' }));
  assert.equal(loadTemplate(file).id, 'bom');
});

test('validation reports every problem, including typos', () => {
  const errors = validateTemplate({
    backgrund: 'x.png',
    placement: { area: { x: '10px', w: 5 }, fit: 'stretch', scale: -1, blend: 'add', offsetX: '3' },
    output: { format: 'gif', quality: 101, width: 0, background: 'white' },
  });
  const expected = [
    'unknown property "backgrund"',
    'background is required',
    'placement.area: unknown property "w"',
    'placement.area.x must be',
    'placement.fit must be one of',
    'placement.blend must be one of',
    'placement.scale must be',
    'placement.offsetX must be',
    'output.format must be one of',
    'output.quality must be',
    'output.width must be a positive integer',
    'output.background must be a hex color',
  ];
  for (const e of expected) assert.ok(errors.some((m) => m.includes(e)), `missing error: ${e}\n${errors.join('\n')}`);
});

test('non-object templates are rejected', () => {
  assert.deepEqual(validateTemplate([]), ['template must be a JSON object']);
  assert.deepEqual(validateTemplate(null), ['template must be a JSON object']);
});

test('loadTemplate throws TemplateError for missing file and bad JSON', () => {
  const dir = tmpDir();
  assert.throws(() => loadTemplate(path.join(dir, 'nope.json')), TemplateError);
  const bad = path.join(dir, 'bad.json');
  fs.writeFileSync(bad, '{ "background": ');
  assert.throws(() => loadTemplate(bad), (err) => err instanceof TemplateError && /not valid JSON/.test(err.message));
});

test('bundled example templates are valid', () => {
  const dir = path.join(__dirname, '..', 'examples', 'templates');
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json'))) {
    const t = loadTemplate(path.join(dir, f));
    assert.ok(fs.existsSync(t.background), `${f}: background missing`);
    if (t.overlay) assert.ok(fs.existsSync(t.overlay), `${f}: overlay missing`);
  }
});
