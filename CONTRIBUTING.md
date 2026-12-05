# Contributing to OpenMockup Engine

Thanks for considering a contribution. This project aims to stay **small, local and dependable**, so please read this short guide first.

## Ways to help

- **Report bugs** with a minimal template and images that reproduce the problem (see the bug report form).
- **Improve docs**: unclear wording, missing examples, translations of the README.
- **Share templates**, but only with photos you created or have explicit rights to redistribute under the MIT license. Do not submit images from paid mockup packs, stock sites or marketplaces.
- **Code**: fixes and features from [ROADMAP.md](ROADMAP.md). For anything larger than a bug fix, open an issue first so we can agree on the approach.

## Development setup

```bash
git clone https://github.com/laylabraceletdesign/open-mockup-engine.git
cd open-mockup-engine
npm install
npm test
```

Node.js 20.9+ is required. Tests use the built-in `node:test` runner. There is no build step.

Useful scripts:

| Command | What it does |
| --- | --- |
| `npm test` | Run all unit, integration, batch and CLI tests |
| `npm run examples` | Regenerate the example images in `examples/` |
| `npm run screenshots` | Regenerate the README images in `docs/images/` |

## Pull request checklist

- [ ] `npm test` passes locally.
- [ ] New behavior has tests. Image tests should check real pixels or dimensions, not just "no error".
- [ ] User-visible changes are documented in `README.md` and listed under `Unreleased` in `CHANGELOG.md`.
- [ ] No new runtime dependency unless discussed in an issue first.
- [ ] No secrets, personal data, customer or order data, or images you do not have the rights to share.

## Coding guidelines

- CommonJS, `'use strict'`, no transpilation.
- Keep geometry in `src/placement.js` pure (no I/O) and unit-tested.
- Error messages should tell the user what to fix, for example `placement.fit must be one of: contain, cover, fill`.
- Prefer clear code over clever code. Small, focused pull requests are easier to review.

## Commit messages

Use short imperative subjects, for example `Add rotation support to placement`. Reference issues as `Fixes #12` where relevant.

## License of contributions

By submitting a contribution you agree that it is licensed under the project's [MIT License](LICENSE), and that you have the right to submit it.

## Code of Conduct

Participation is governed by our [Code of Conduct](CODE_OF_CONDUCT.md).
