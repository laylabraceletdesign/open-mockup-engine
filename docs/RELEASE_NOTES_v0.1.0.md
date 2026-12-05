# OpenMockup Engine v0.1.0

First public release of a small, local product mockup generator for e-commerce sellers.

Describe a product photo's print area once in a JSON template, then place any number of transparent artworks on any number of templates with a single command. Everything runs on your computer: no account, no API key, no upload.

## Highlights

- `openmockup render`, `openmockup batch` and `openmockup validate` commands
- Transparent PNG artwork with correct alpha blending
- Automatic scaling (`contain`, `cover`, `fill`), alignment, scale and offsets. Print areas can be given in pixels or percent.
- Optional overlay layer (frames, glare, shadows) and blend modes such as `multiply` for fabric texture
- JPG, PNG and WebP output, with configurable quality and max width or height
- Batch processing with parallel workers. One bad file does not stop the run.
- One runtime dependency: [sharp](https://sharp.pixelplumbing.com/)

## Install

```bash
git clone https://github.com/laylabraceletdesign/open-mockup-engine.git
cd open-mockup-engine && npm install
node bin/openmockup.js batch -t examples/templates -a examples/artwork -o out
```

Requires Node.js 20.9+.

## Known limitations

Artwork is placed flat. There is no perspective, warp or rotation yet, no background removal, and print areas are set by hand. See the README's Limitations section and ROADMAP.md.

## Feedback

This is an early release. Bug reports and feature requests describing your real mockup workflow are very welcome in the issue tracker.
