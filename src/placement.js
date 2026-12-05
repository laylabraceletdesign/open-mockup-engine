'use strict';

const PERCENT = /^\s*(-?\d+(?:\.\d+)?)%\s*$/;

/**
 * Convert a length given as pixels (number) or a percentage string ("50%")
 * into pixels relative to `total`.
 */
function resolveLength(value, total, name) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const m = PERCENT.exec(value);
    if (m) return (parseFloat(m[1]) / 100) * total;
  }
  throw new TypeError(`${name} must be a number of pixels or a percentage string such as "50%"`);
}

/**
 * Resolve a template placement area against the background size.
 * Missing area means the whole background.
 */
function resolveArea(area, bgWidth, bgHeight) {
  const a = area || {};
  const x = Math.round(resolveLength(a.x ?? 0, bgWidth, 'placement.area.x'));
  const y = Math.round(resolveLength(a.y ?? 0, bgHeight, 'placement.area.y'));
  const width = Math.round(resolveLength(a.width ?? '100%', bgWidth, 'placement.area.width'));
  const height = Math.round(resolveLength(a.height ?? '100%', bgHeight, 'placement.area.height'));

  if (width <= 0 || height <= 0) {
    throw new RangeError(`placement.area must have a positive size (got ${width}x${height})`);
  }
  if (x < 0 || y < 0 || x + width > bgWidth || y + height > bgHeight) {
    throw new RangeError(
      `placement.area (${x},${y} ${width}x${height}) lies outside the background (${bgWidth}x${bgHeight})`
    );
  }
  return { x, y, width, height };
}

/**
 * Compute where and how large the artwork is drawn.
 * Returns the full artwork rectangle (may extend past the area for
 * fit "cover", scale > 1 or offsets) and the visible part clipped to the area.
 */
function computePlacement({
  artWidth,
  artHeight,
  area,
  fit = 'contain',
  scale = 1,
  alignX = 'center',
  alignY = 'center',
  offsetX = 0,
  offsetY = 0,
}) {
  if (!(artWidth > 0 && artHeight > 0)) throw new RangeError('Artwork has no size');
  if (!(scale > 0)) throw new RangeError('placement.scale must be greater than 0');
  for (const k of ['x', 'y', 'width', 'height']) {
    if (!Number.isFinite(area?.[k])) throw new TypeError(`area.${k} must be a resolved pixel number`);
  }
  if (!Number.isFinite(offsetX) || !Number.isFinite(offsetY)) throw new TypeError('offsets must be numbers');

  const boxW = area.width * scale;
  const boxH = area.height * scale;
  let w;
  let h;
  if (fit === 'fill') {
    w = boxW;
    h = boxH;
  } else if (fit === 'contain' || fit === 'cover') {
    const pick = fit === 'cover' ? Math.max : Math.min;
    const ratio = pick(boxW / artWidth, boxH / artHeight);
    w = artWidth * ratio;
    h = artHeight * ratio;
  } else {
    throw new RangeError(`Unknown fit "${fit}"`);
  }
  const width = Math.max(1, Math.round(w));
  const height = Math.max(1, Math.round(h));

  const freeX = area.width - width;
  const freeY = area.height - height;
  const ax = { left: 0, center: 0.5, right: 1 }[alignX];
  const ay = { top: 0, center: 0.5, bottom: 1 }[alignY];
  if (ax === undefined) throw new RangeError(`Unknown alignX "${alignX}"`);
  if (ay === undefined) throw new RangeError(`Unknown alignY "${alignY}"`);

  const left = Math.round(area.x + freeX * ax + offsetX);
  const top = Math.round(area.y + freeY * ay + offsetY);

  // Visible part: intersection of the artwork rectangle with the area.
  const vx1 = Math.max(left, area.x);
  const vy1 = Math.max(top, area.y);
  const vx2 = Math.min(left + width, area.x + area.width);
  const vy2 = Math.min(top + height, area.y + area.height);
  const visible =
    vx2 > vx1 && vy2 > vy1
      ? {
          left: vx1,
          top: vy1,
          width: vx2 - vx1,
          height: vy2 - vy1,
          // offset of the visible part inside the resized artwork
          cropLeft: vx1 - left,
          cropTop: vy1 - top,
        }
      : null;

  return { width, height, left, top, visible };
}

module.exports = { resolveLength, resolveArea, computePlacement };
