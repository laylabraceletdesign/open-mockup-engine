'use strict';

const fs = require('fs');
const path = require('path');

const FORMATS = ['png', 'jpg', 'jpeg', 'webp'];
const FITS = ['contain', 'cover', 'fill'];
const ALIGN_X = ['left', 'center', 'right'];
const ALIGN_Y = ['top', 'center', 'bottom'];
const BLENDS = ['over', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'soft-light', 'hard-light'];

const TOP_KEYS = ['name', 'description', 'background', 'overlay', 'placement', 'output'];
const PLACEMENT_KEYS = ['area', 'fit', 'scale', 'alignX', 'alignY', 'offsetX', 'offsetY', 'blend'];
const AREA_KEYS = ['x', 'y', 'width', 'height'];
const OUTPUT_KEYS = ['format', 'quality', 'width', 'height', 'background'];

const PERCENT = /^\s*-?\d+(?:\.\d+)?%\s*$/;
const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

class TemplateError extends Error {
  constructor(file, errors) {
    super(`Invalid template ${file}:\n  - ${errors.join('\n  - ')}`);
    this.name = 'TemplateError';
    this.file = file;
    this.errors = errors;
  }
}

function isObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function unknownKeys(obj, allowed, where, errors) {
  for (const k of Object.keys(obj)) {
    if (!allowed.includes(k)) errors.push(`${where}: unknown property "${k}"`);
  }
}

function checkLength(v, where, errors) {
  if (v === undefined) return;
  if (typeof v === 'number' && Number.isFinite(v)) return;
  if (typeof v === 'string' && PERCENT.test(v)) return;
  errors.push(`${where} must be a number of pixels or a percentage string such as "50%"`);
}

function checkEnum(v, list, where, errors) {
  if (v !== undefined && !list.includes(v)) errors.push(`${where} must be one of: ${list.join(', ')}`);
}

function checkPositiveInt(v, where, errors) {
  if (v !== undefined && !(Number.isInteger(v) && v > 0)) errors.push(`${where} must be a positive integer`);
}

/** Validate a parsed template object. Returns a list of error strings (empty when valid). */
function validateTemplate(t) {
  const errors = [];
  if (!isObject(t)) return ['template must be a JSON object'];
  unknownKeys(t, TOP_KEYS, 'template', errors);

  if (t.name !== undefined && typeof t.name !== 'string') errors.push('name must be a string');
  if (t.description !== undefined && typeof t.description !== 'string') errors.push('description must be a string');
  if (typeof t.background !== 'string' || !t.background) errors.push('background is required and must be a file path');
  if (t.overlay !== undefined && (typeof t.overlay !== 'string' || !t.overlay)) errors.push('overlay must be a file path');

  if (t.placement !== undefined) {
    const p = t.placement;
    if (!isObject(p)) {
      errors.push('placement must be an object');
    } else {
      unknownKeys(p, PLACEMENT_KEYS, 'placement', errors);
      if (p.area !== undefined) {
        if (!isObject(p.area)) errors.push('placement.area must be an object');
        else {
          unknownKeys(p.area, AREA_KEYS, 'placement.area', errors);
          for (const k of AREA_KEYS) checkLength(p.area[k], `placement.area.${k}`, errors);
        }
      }
      checkEnum(p.fit, FITS, 'placement.fit', errors);
      checkEnum(p.alignX, ALIGN_X, 'placement.alignX', errors);
      checkEnum(p.alignY, ALIGN_Y, 'placement.alignY', errors);
      checkEnum(p.blend, BLENDS, 'placement.blend', errors);
      if (p.scale !== undefined && !(typeof p.scale === 'number' && p.scale > 0 && p.scale <= 10)) {
        errors.push('placement.scale must be a number greater than 0 and at most 10');
      }
      for (const k of ['offsetX', 'offsetY']) {
        if (p[k] !== undefined && !(typeof p[k] === 'number' && Number.isFinite(p[k]))) {
          errors.push(`placement.${k} must be a number of pixels`);
        }
      }
    }
  }

  if (t.output !== undefined) {
    const o = t.output;
    if (!isObject(o)) {
      errors.push('output must be an object');
    } else {
      unknownKeys(o, OUTPUT_KEYS, 'output', errors);
      checkEnum(o.format, FORMATS, 'output.format', errors);
      if (o.quality !== undefined && !(Number.isInteger(o.quality) && o.quality >= 1 && o.quality <= 100)) {
        errors.push('output.quality must be an integer from 1 to 100');
      }
      checkPositiveInt(o.width, 'output.width', errors);
      checkPositiveInt(o.height, 'output.height', errors);
      if (o.background !== undefined && !(typeof o.background === 'string' && HEX_COLOR.test(o.background))) {
        errors.push('output.background must be a hex color such as "#ffffff"');
      }
    }
  }
  return errors;
}

/**
 * Read, validate and normalise a template file. Image paths are resolved
 * relative to the template file's folder.
 */
function loadTemplate(file) {
  const abs = path.resolve(file);
  let raw;
  try {
    raw = fs.readFileSync(abs, 'utf8');
  } catch (err) {
    throw new TemplateError(file, [`cannot read file (${err.code || err.message})`]);
  }
  let data;
  try {
    data = JSON.parse(raw.replace(/^﻿/, ''));
  } catch (err) {
    throw new TemplateError(file, [`not valid JSON (${err.message})`]);
  }
  const errors = validateTemplate(data);
  if (errors.length) throw new TemplateError(file, errors);

  const dir = path.dirname(abs);
  const p = data.placement || {};
  const o = data.output || {};
  return {
    file: abs,
    id: path.basename(abs, path.extname(abs)),
    name: data.name || path.basename(abs, path.extname(abs)),
    background: path.resolve(dir, data.background),
    overlay: data.overlay ? path.resolve(dir, data.overlay) : null,
    placement: {
      area: p.area || null,
      fit: p.fit || 'contain',
      scale: p.scale ?? 1,
      alignX: p.alignX || 'center',
      alignY: p.alignY || 'center',
      offsetX: p.offsetX ?? 0,
      offsetY: p.offsetY ?? 0,
      blend: p.blend || 'over',
    },
    output: {
      format: normaliseFormat(o.format || 'png'),
      quality: o.quality ?? 90,
      width: o.width ?? null,
      height: o.height ?? null,
      background: o.background || '#ffffff',
    },
  };
}

function normaliseFormat(f) {
  const lower = String(f).toLowerCase();
  return lower === 'jpeg' ? 'jpg' : lower;
}

module.exports = { loadTemplate, validateTemplate, normaliseFormat, TemplateError, FORMATS, BLENDS, FITS };
