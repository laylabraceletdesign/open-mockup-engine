# Roadmap

This roadmap shows direction, not promises. Priorities follow user feedback, so please open an issue if something here, or something missing, matters to you.

Guiding principles: **local first, no mandatory paid services, deterministic output, few dependencies.**

## v0.2: Placement realism

- [ ] Artwork rotation (`placement.rotate`, degrees)
- [ ] Four-corner perspective placement for products photographed at an angle
- [ ] Optional opacity for the artwork layer
- [ ] Optional mask image to clip artwork to non-rectangular print areas

## v0.3: Workflow

- [ ] Publish to npm (`npx open-mockup-engine ...`)
- [ ] Multiple artwork slots per template (sets, bundles, multi-frame walls)
- [ ] Batch manifest file (explicit artwork-template pairs and output names)
- [ ] Machine-readable batch report (`--report results.json`)

## Later / under consideration

- [ ] Simple local web page to pick the print area visually and export the template JSON
- [ ] Displacement map for fabric folds and curved surfaces
- [ ] Community template gallery (only photos with clear redistribution rights)

## Out of scope

- Uploading to marketplaces or managing listings
- Mandatory cloud or AI services (optional plug-ins may be discussed)
- Bundling commercial mockup photos without redistribution rights
