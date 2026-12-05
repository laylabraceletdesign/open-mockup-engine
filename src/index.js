'use strict';

const { loadTemplate, validateTemplate, TemplateError } = require('./template');
const { renderMockup, renderMockupToFile } = require('./compose');
const { runBatch, collectFiles } = require('./batch');
const { resolveArea, computePlacement } = require('./placement');

module.exports = {
  loadTemplate,
  validateTemplate,
  TemplateError,
  renderMockup,
  renderMockupToFile,
  runBatch,
  collectFiles,
  resolveArea,
  computePlacement,
};
