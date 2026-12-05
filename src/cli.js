'use strict';

const path = require('path');
const { parseArgs } = require('util');
const { loadTemplate, TemplateError } = require('./template');
const { renderMockupToFile, resolveOutput } = require('./compose');
const { runBatch } = require('./batch');
const pkg = require('../package.json');

const HELP = `OpenMockup Engine ${pkg.version} - local product mockup generator

Usage:
  openmockup render   --template <file.json> --artwork <image> [--out <file>] [output options]
  openmockup batch    --template <file|dir>... --artwork <file|dir>... --out-dir <dir> [--concurrency <n>] [output options]
  openmockup validate <file.json>...
  openmockup --help | --version

Output options (override the template's "output" settings):
  --format <png|jpg|webp>   Output format. For render, inferred from --out extension if omitted.
  --width <px>              Max output width (aspect ratio is kept)
  --height <px>             Max output height (aspect ratio is kept)
  --quality <1-100>         JPG/WebP quality
  --background <#rrggbb>    Fill color used when flattening transparency to JPG

Exit codes: 0 success, 1 a mockup failed, 2 invalid usage or template.
Docs: ${pkg.homepage}`;

class UsageError extends Error {}

function int(value, name, min, max) {
  if (value === undefined) return undefined;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new UsageError(`--${name} must be an integer from ${min} to ${max}`);
  return n;
}

function outputOverrides(v) {
  const o = {};
  if (v.format !== undefined) o.format = v.format;
  if (v.width !== undefined) o.width = int(v.width, 'width', 1, 100000);
  if (v.height !== undefined) o.height = int(v.height, 'height', 1, 100000);
  if (v.quality !== undefined) o.quality = int(v.quality, 'quality', 1, 100);
  if (v.background !== undefined) {
    if (!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.background)) throw new UsageError('--background must be a hex color such as #ffffff');
    o.background = v.background;
  }
  return o;
}

const OUTPUT_OPTS = {
  format: { type: 'string' },
  width: { type: 'string' },
  height: { type: 'string' },
  quality: { type: 'string' },
  background: { type: 'string' },
};

async function cmdRender(args, io) {
  const { values } = parseArgs({
    args,
    options: { template: { type: 'string', short: 't' }, artwork: { type: 'string', short: 'a' }, out: { type: 'string', short: 'o' }, ...OUTPUT_OPTS },
    strict: true,
  });
  if (!values.template || !values.artwork) throw new UsageError('render needs --template and --artwork');
  const overrides = outputOverrides(values);
  if (!overrides.format && values.out && path.extname(values.out)) overrides.format = path.extname(values.out).slice(1);

  const template = loadTemplate(values.template);
  const fmt = resolveOutput(template, overrides).format;
  const out =
    values.out || `${path.basename(values.artwork, path.extname(values.artwork))}--${template.id}.${fmt}`;
  const r = await renderMockupToFile(template, values.artwork, out, overrides);
  io.out(`Wrote ${r.output} (${r.width}x${r.height} ${r.format})`);
  return 0;
}

async function cmdBatch(args, io) {
  const { values } = parseArgs({
    args,
    options: {
      template: { type: 'string', short: 't', multiple: true },
      artwork: { type: 'string', short: 'a', multiple: true },
      'out-dir': { type: 'string', short: 'o' },
      concurrency: { type: 'string' },
      ...OUTPUT_OPTS,
    },
    strict: true,
  });
  if (!values.template || !values.artwork || !values['out-dir']) {
    throw new UsageError('batch needs --template, --artwork and --out-dir');
  }
  const started = Date.now();
  const results = await runBatch({
    templates: values.template,
    artworks: values.artwork,
    outDir: values['out-dir'],
    overrides: outputOverrides(values),
    concurrency: int(values.concurrency, 'concurrency', 1, 64) ?? 2,
    onResult: (r, done, total) => {
      const tag = `[${String(done).padStart(String(total).length)}/${total}]`;
      if (r.ok) io.out(`${tag} ok    ${r.output}`);
      else io.err(`${tag} FAIL  ${path.basename(r.artwork)} + ${path.basename(r.template)}: ${r.error}`);
    },
  });
  const failed = results.filter((r) => !r.ok).length;
  io.out(`Done: ${results.length - failed} succeeded, ${failed} failed in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  return failed ? 1 : 0;
}

async function cmdValidate(args, io) {
  const { positionals } = parseArgs({ args, allowPositionals: true, strict: true, options: {} });
  if (!positionals.length) throw new UsageError('validate needs at least one template file');
  let bad = 0;
  for (const f of positionals) {
    try {
      loadTemplate(f);
      io.out(`valid    ${f}`);
    } catch (err) {
      bad++;
      io.err(err.message);
    }
  }
  return bad ? 2 : 0;
}

async function main(argv, io = { out: console.log, err: console.error }) {
  const [cmd, ...rest] = argv;
  try {
    if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help') {
      io.out(HELP);
      return cmd ? 0 : 2;
    }
    if (cmd === '--version' || cmd === '-v') {
      io.out(pkg.version);
      return 0;
    }
    if (cmd === 'render') return await cmdRender(rest, io);
    if (cmd === 'batch') return await cmdBatch(rest, io);
    if (cmd === 'validate') return await cmdValidate(rest, io);
    throw new UsageError(`Unknown command "${cmd}". Run "openmockup --help".`);
  } catch (err) {
    if (err instanceof UsageError || err.code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION' || err.code === 'ERR_PARSE_ARGS_INVALID_OPTION_VALUE' || err.code === 'ERR_PARSE_ARGS_UNEXPECTED_POSITIONAL') {
      io.err(`Error: ${err.message}`);
      return 2;
    }
    if (err instanceof TemplateError) {
      io.err(err.message);
      return 2;
    }
    io.err(`Error: ${err.message}`);
    return 1;
  }
}

module.exports = { main, HELP };
