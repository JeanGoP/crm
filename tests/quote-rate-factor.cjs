const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../frontend/node_modules/typescript');

const context = { exports: {} };
const source = fs.readFileSync(path.join(__dirname, '../frontend/src/quoteRateFactor.ts'), 'utf8');
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, context);
const { formatQuoteRateFactor: format, parseQuoteRateFactor: parse } = context.exports;

for (const [draft, expected] of [['3,60', 3.6], ['3.60', 3.6], [' 3,599 ', 3.599], ['0', 0], ['0,000', 0], ['999,999', 999.999]])
  assert.equal(parse(draft), expected, draft);

for (const draft of ['', ' ', '3,', '3.', '-3', '3,5991', '1000', '3,60.1', '3,6%', '3e0', 'Infinity'])
  assert.equal(parse(draft), undefined, draft);

assert.equal(format(3.599), '3,599');
assert.equal(format(0), '0');
for (const value of [0.001, 3.6, 3.599, 999.999]) assert.equal(parse(format(value)), value);
console.log('OK: factor mensual con coma o punto, hasta tres decimales y sin convertir vacíos a cero.');
