# Maintainer Guide

## Repository settings (one-time, on GitHub)

- **Description:** Local, free product mockup generator: place transparent artwork onto product photos from JSON templates, one image or in batch. No paid APIs.
- **Topics:** `mockup`, `product-mockup`, `mockup-generator`, `ecommerce`, `etsy`, `print-on-demand`, `sharp`, `image-processing`, `nodejs`, `cli`, `batch-processing`
- Settings -> Code security: enable **Private vulnerability reporting**, **Dependabot alerts** and **Secret scanning / push protection**.
- Settings -> Branches: protect `main` (require the CI checks to pass, no force pushes).
- Settings -> General: enable Issues, disable Wiki (docs live in the repo).

## Day-to-day

- Triage new issues with the `bug`, `enhancement`, `question` and `good first issue` labels.
- Ask for a minimal template and images to reproduce problems. Never ask for customer data.
- Reject contributed images unless the contributor states they own them or have the right to license them as MIT.

## Release checklist

1. `git switch main && git pull`
2. `npm ci && npm test` (all green)
3. `npm audit --omit=dev` (no moderate or higher issues)
4. Update `CHANGELOG.md`: move `Unreleased` items under the new version and date.
5. `npm version <patch|minor|major>`, which updates `package.json` and creates the commit and tag.
6. `git push --follow-tags`
7. On GitHub: Releases -> Draft a new release -> choose the tag, and paste the changelog section (see `docs/RELEASE_NOTES_v0.1.0.md` for the format).
8. Optional, once npm publishing is decided: `npm publish --dry-run`, check the file list, then `npm publish`.

## Regenerating assets

```bash
npm run examples      # examples/templates/*.png, examples/artwork/*.png
npm run screenshots   # docs/images/before-after-*.jpg
```

If the example images change, check that the coordinates in `examples/templates/*.json` still match. The generator prints the poster window area.

## Security and privacy rules for this repository

- This project needs **no** secrets. Any key, token or `.env` file in a pull request is a mistake: do not merge it, and ask the contributor to rotate the credential.
- Do not add marketplace integrations (Etsy, Shopify and similar) to this repository. They are out of scope.
