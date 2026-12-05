'use strict';

const fs = require('fs');
const path = require('path');
const { loadTemplate } = require('./template');
const { renderMockupToFile, resolveOutput } = require('./compose');

const IMAGE_EXT = ['.png', '.jpg', '.jpeg', '.webp', '.tif', '.tiff', '.avif', '.gif'];

/**
 * Expand a list of files and folders into a sorted list of files with
 * one of the given extensions. Folders are read one level deep.
 */
function collectFiles(inputs, extensions) {
  const out = new Set();
  for (const input of [].concat(inputs || [])) {
    const abs = path.resolve(input);
    if (!fs.existsSync(abs)) throw new Error(`Path not found: ${input}`);
    if (fs.statSync(abs).isDirectory()) {
      for (const name of fs.readdirSync(abs).sort()) {
        const f = path.join(abs, name);
        if (extensions.includes(path.extname(name).toLowerCase()) && fs.statSync(f).isFile()) out.add(f);
      }
    } else {
      out.add(abs);
    }
  }
  return [...out];
}

function safeName(s) {
  return s.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'mockup';
}

/**
 * Render every artwork onto every template.
 * Failures are recorded per job; the batch keeps going.
 * @returns {Promise<Array<{artwork, template, output, ok, error, ms}>>}
 */
async function runBatch({ templates, artworks, outDir, overrides = {}, concurrency = 2, onResult } = {}) {
  if (!outDir) throw new Error('outDir is required');
  const templateFiles = collectFiles(templates, ['.json']);
  const artworkFiles = collectFiles(artworks, IMAGE_EXT);
  if (!templateFiles.length) throw new Error('No template (.json) files found');
  if (!artworkFiles.length) throw new Error('No artwork images found');

  const loaded = templateFiles.map((f) => loadTemplate(f)); // fail fast on bad templates
  const used = new Set();
  const jobs = [];
  for (const art of artworkFiles) {
    for (const tpl of loaded) {
      const fmt = resolveOutput(tpl, overrides).format;
      const base = `${safeName(path.basename(art, path.extname(art)))}--${safeName(tpl.id)}`;
      let name = `${base}.${fmt}`;
      for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base}-${n}.${fmt}`;
      used.add(name.toLowerCase());
      jobs.push({ artwork: art, template: tpl, output: path.join(path.resolve(outDir), name) });
    }
  }

  const results = new Array(jobs.length);
  let next = 0;
  let done = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(concurrency, jobs.length)) }, async () => {
    while (next < jobs.length) {
      const i = next++;
      const job = jobs[i];
      const start = Date.now();
      let result;
      try {
        await renderMockupToFile(job.template, job.artwork, job.output, overrides);
        result = { artwork: job.artwork, template: job.template.file, output: job.output, ok: true, ms: Date.now() - start };
      } catch (err) {
        result = { artwork: job.artwork, template: job.template.file, output: null, ok: false, error: err.message, ms: Date.now() - start };
      }
      results[i] = result;
      done++;
      if (onResult) onResult(result, done, jobs.length);
    }
  });
  await Promise.all(workers);
  return results;
}

module.exports = { runBatch, collectFiles, IMAGE_EXT };
