# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x | Yes |
| < 0.1 | No |

## Reporting a vulnerability

**Please do not open a public issue for security problems.**

Report privately with GitHub's private vulnerability reporting: open the repository's **Security** tab and choose **Report a vulnerability**. Include:

- a description of the issue and its impact,
- steps or files to reproduce it (a template JSON and images if relevant),
- the OpenMockup Engine, Node.js and OS versions.

This is a volunteer-maintained project. We aim to acknowledge reports within 7 days and to agree on a disclosure timeline with you. Credit will be given in the release notes unless you prefer otherwise.

## Security model

OpenMockup Engine is a local tool. It makes **no network requests** and needs no credentials. Things to be aware of:

- **Templates can reference any local file path.** A template from an untrusted source can make the tool read local images it points to and embed them in the output. Review third-party templates before running them, the same as you would any downloaded script configuration.
- **Image decoding** is done by sharp and libvips. Keep dependencies updated (`npm audit`, `npm update`). sharp's default limit of about 268 megapixels per input image is left enabled to reduce the risk from decompression bombs.
- Output files are written only to the path you give (`--out` / `--out-dir`). Existing files with the same name **are overwritten**.

Vulnerabilities in sharp or libvips themselves should be reported upstream to [lovell/sharp](https://github.com/lovell/sharp/security) and [libvips](https://github.com/libvips/libvips/security).
