# OpenMockup Engine

**Local, free product mockup generator for small e-commerce sellers.**
Put transparent artwork onto product photos using simple JSON templates, either one image at a time or in batches, entirely on your own computer.

[![CI](https://github.com/laylabraceletdesign/open-mockup-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/laylabraceletdesign/open-mockup-engine/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

![Artwork + blank framed poster template -> finished mockup](docs/images/before-after-poster.jpg)
![Artwork + tote bag template -> finished mockup with fabric texture showing through](docs/images/before-after-tote.jpg)

> **Status: early (v0.1.0).** The core engine works and its test suite passes. CI is set up to run it on Windows, macOS and Linux. The project is new and its API may still change before 1.0. See [Limitations](#limitations).

## Contents

- [Why this exists](#why-this-exists)
- [Features](#features)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Usage examples](#usage-examples)
- [Template configuration reference](#template-configuration-reference)
- [JavaScript API](#javascript-api)
- [Architecture overview](#architecture-overview)
- [Limitations](#limitations)
- [Contributing](#contributing)
- [License](#license)

## Why this exists

Small shops on Etsy, Shopify and similar marketplaces need many product images: every design times every product, color and angle. The usual options are:

- **Online mockup generators**: monthly subscriptions, per-image limits, and your unreleased designs are uploaded to someone else's server.
- **Image-generation AI services**: paid per call, results vary from run to run, and they may change or invent details of your artwork.
- **Manual editing in Photoshop or GIMP**: precise, but slow when you have 40 designs and 6 templates.

OpenMockup Engine takes a deterministic, local approach. You describe **once**, in a small JSON file, where artwork goes on a product photo. After that, any number of designs can be placed on any number of templates with one command. The same input always gives the same output. Nothing leaves your machine, and no account, API key or internet connection is needed after installation.

## Features

All of the following work today and are covered by automated tests:

- **Transparent PNG artwork**: alpha, including soft or semi-transparent edges, is preserved and blended correctly.
- **Automatic scaling**: artwork is fitted to a print area with `contain` (default), `cover` (fills the area and is clipped to it) or `fill`.
- **Configurable positioning**: centered by default, with `left/center/right` and `top/center/bottom` alignment, a scale factor and pixel offsets. Areas can be given in pixels or as percentages of the photo.
- **Overlays**: an optional transparent PNG drawn on top of the artwork, for frames, glass glare, shadows or folds.
- **Blend modes**: `over` (default), or `multiply`, `screen`, `overlay` and others so fabric or paper texture shows through the ink.
- **Batch generation**: every artwork times every template, with parallel workers. A broken file does not stop the batch.
- **JSON templates**: validated with clear error messages, including typo detection for unknown keys.
- **Output formats**: JPG, PNG and WebP, with configurable quality.
- **Output resolution**: set max width and/or height. The aspect ratio is always kept.
- **Command-line interface**: `render`, `batch` and `validate` commands, with meaningful exit codes for scripting.
- **Local processing**: built on [sharp](https://sharp.pixelplumbing.com/) (libvips). No external API, no telemetry.
- **Cross-platform**: pure JavaScript plus sharp's prebuilt binaries. The CI workflow runs the test suite on Windows, macOS and Linux with Node 20, 22 and 24.

## Installation

Requirements: **Node.js 20.9 or newer**. No other system libraries are needed, because sharp ships prebuilt binaries for Windows (x64, arm64), macOS (x64, arm64) and Linux (x64, arm64, glibc and musl).

The package is not yet published to npm. Install it from GitHub:

```bash
git clone https://github.com/laylabraceletdesign/open-mockup-engine.git
cd open-mockup-engine
npm install
npm link        # optional: makes the `openmockup` command available everywhere
```

Without `npm link`, run `node bin/openmockup.js` instead of `openmockup`.

## Quick start

The repository includes two example templates and two example artworks. All of them were made for this project and are MIT-licensed.

```bash
# One mockup
openmockup render --template examples/templates/poster-frame.json \
                  --artwork  examples/artwork/mountains.png \
                  --out      out/mountains-poster.jpg

# Every artwork on every template
openmockup batch --template examples/templates --artwork examples/artwork --out-dir out
```

```text
[1/4] ok    out/mountains--tote-bag.png
[2/4] ok    out/mountains--poster-frame.jpg
[3/4] ok    out/sunburst--poster-frame.jpg
[4/4] ok    out/sunburst--tote-bag.png
Done: 4 succeeded, 0 failed in 0.4s
```

## Usage examples

**Make your own template.** Take a photo of your blank product (or use a mockup photo you have the rights to). Open it in any image viewer that shows pixel coordinates, note the rectangle where the design should go, and write:

```json
{
  "name": "White mug, front",
  "background": "photos/mug-white.jpg",
  "placement": {
    "area": { "x": 410, "y": 380, "width": 520, "height": 600 },
    "blend": "multiply"
  },
  "output": { "format": "jpg", "quality": 88, "width": 2000 }
}
```

Image paths are relative to the JSON file. Check the template before using it:

```bash
openmockup validate templates/mug.json
```

**Etsy-sized JPGs for a whole collection:**

```bash
openmockup batch -t templates/ -a designs/ -o listing-images/ --format jpg --width 2000 --quality 85
```

**WebP for a website, using 4 parallel workers:**

```bash
openmockup batch -t templates/ -a designs/ -o web/ --format webp --width 1200 --concurrency 4
```

**Several template folders or single files.** `--template` and `--artwork` can be repeated:

```bash
openmockup batch -t templates/mugs -t templates/totes/natural.json -a designs/spring -o out/
```

Output files are named `<artwork>--<template>.<format>`. If two inputs would produce the same name, a numeric suffix is added instead of overwriting.

**CLI exit codes:** `0` everything succeeded, `1` at least one mockup failed, `2` invalid usage or invalid template.

## Template configuration reference

```jsonc
{
  "name": "Framed poster",          // optional, display name (default: file name)
  "description": "...",            // optional, free text
  "background": "frame-bg.png",     // REQUIRED, product photo (PNG, JPG, WebP, TIFF, AVIF, GIF)
  "overlay": "frame-overlay.png",   // optional, transparent PNG drawn ON TOP of the artwork
  "placement": {
    "area": {                       // optional, print area (default: whole background)
      "x": 540, "y": 250,           //   pixels, or percent of background: "32%"
      "width": 520, "height": 700   //   default "100%"
    },
    "fit": "contain",               // contain | cover | fill            (default: contain)
    "scale": 1.0,                   // 0 < scale <= 10, size relative to the area (default: 1)
    "alignX": "center",             // left | center | right             (default: center)
    "alignY": "center",             // top | center | bottom             (default: center)
    "offsetX": 0, "offsetY": 0,     // pixels, applied after alignment   (default: 0)
    "blend": "over"                 // over | multiply | screen | overlay | darken | lighten |
                                    // soft-light | hard-light           (default: over)
  },
  "output": {
    "format": "png",                // png | jpg | jpeg | webp           (default: png)
    "quality": 90,                  // 1-100, JPG and WebP               (default: 90)
    "width": 2000,                  // optional, max width in px
    "height": 2000,                 // optional, max height in px
    "background": "#ffffff"         // fill color when flattening transparency to JPG
  }
}
```

Notes:

- Coordinates refer to the background image **after** EXIF orientation is applied, which is how image viewers show it.
- `contain` never crops the artwork. `cover` fills the area and crops what spills over. `fill` stretches the artwork to the area's exact size.
- The artwork is always clipped to the `area`, so `scale > 1` or offsets cannot spill onto the rest of the photo.
- The overlay is resized to the background's size, so make it with the same dimensions.
- `width` and `height` resize the final image to fit inside the given box. Upscaling is allowed.
- Unknown keys are reported as errors, which catches typos such as `"backgrund"`.
- CLI flags `--format`, `--width`, `--height`, `--quality` and `--background` override the template's `output` values.

## JavaScript API

```js
const { loadTemplate, renderMockup, renderMockupToFile, runBatch } = require('open-mockup-engine');

const template = loadTemplate('templates/mug.json');           // throws TemplateError with all problems listed
const { buffer, width, height } = await renderMockup(template, 'designs/cat.png', { format: 'webp' });
await renderMockupToFile(template, 'designs/cat.png', 'out/cat-mug.jpg', { width: 1500 });

const results = await runBatch({
  templates: ['templates/'],
  artworks: ['designs/'],
  outDir: 'out/',
  overrides: { format: 'jpg' },
  concurrency: 2,
  onResult: (r, done, total) => console.log(done, total, r.ok ? r.output : r.error),
});
```

## Architecture overview

```text
bin/openmockup.js      CLI entry point (thin wrapper)
src/cli.js             argument parsing (node:util parseArgs), commands, exit codes
src/template.js        JSON loading, validation, defaults, relative path resolution
src/placement.js       pure geometry: area resolution, fit/align/scale/offset, clipping
src/compose.js         sharp pipeline: decode -> resize -> clip -> composite -> overlay -> resize -> encode
src/batch.js           input expansion, job list, worker pool, per-job error capture
src/index.js           public API
scripts/               regenerate example images and README screenshots
test/                  node:test unit, integration, batch and CLI tests
```

Design choices:

- **One runtime dependency** (`sharp`). The CLI parser and test runner are both built into Node.js.
- **Geometry is pure and separate** from image I/O, so placement logic is unit-tested without touching any images.
- **Composite before resize.** The artwork is placed at the background's full resolution, then the final image is scaled once. This keeps placement exact and output sharp.
- **Deterministic.** There is no randomness and no network, and identical inputs give identical output.

## Limitations

These are real gaps in v0.1.0. Please don't assume otherwise:

- **No perspective or warp.** Artwork is placed as a flat, axis-aligned rectangle. Mugs, curved surfaces, folds, and products photographed at an angle will not look realistic yet. The `multiply` blend and overlays help with texture and shading, but not with shape.
- **No rotation** of the artwork.
- **No background removal.** Artwork should already be a transparent PNG. A white background will be placed as a white rectangle.
- **The print area is set by hand**, in pixels or percent. There is no visual editor or auto-detection.
- **One artwork per template.** Multi-slot templates, such as a set of three frames, are not supported.
- **No PSD or smart-object support.**
- **Not yet on npm.** Install from GitHub for now.
- Very large images are limited by sharp's default pixel limit (about 268 megapixels per image) as a safety measure.

See [ROADMAP.md](ROADMAP.md) for what is planned.

## Contributing

Contributions are welcome: bug reports, templates you have the rights to share, docs and code. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). Report security issues privately as described in [SECURITY.md](SECURITY.md).

```bash
npm install
npm test
```

## License

[MIT](LICENSE). The bundled example images in `examples/` and `docs/images/` were generated by `scripts/` for this project and are covered by the same license.

Dependency licenses: sharp is Apache-2.0. Its prebuilt libvips binaries are LGPL-3.0-or-later, are installed separately as npm packages, and are not bundled into this repository.
