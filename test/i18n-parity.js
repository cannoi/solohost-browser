'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const L = ['en', 'vi', 'zh', 'es', 'fr', 'pt', 'hi', 'ar', 'id', 'ko', 'ja', 'tr', 'th', 'bn', 'fil', 'ru', 'de'];
const dir = path.join(__dirname, '../public/locales');
const en = JSON.parse(fs.readFileSync(path.join(dir, 'en.json'), 'utf8'));
const keys = Object.keys(en);
for (const l of L) {
  const d = JSON.parse(fs.readFileSync(path.join(dir, l + '.json'), 'utf8'));
  const k = Object.keys(d);
  assert.deepStrictEqual(keys.filter((x) => !k.includes(x)), [], l + ' missing keys');
  assert.deepStrictEqual(k.filter((x) => !keys.includes(x)), [], l + ' extra keys');
  for (const x of k) assert.ok(String(d[x]).trim().length, l + '.' + x + ' empty');
  if (l !== 'en') {
    // tour text must be genuinely translated (not left English)
    assert.notStrictEqual(d.lt_tour1, en.lt_tour1, l + ' lt_tour1 untranslated');
    assert.notStrictEqual(d.lt_tour3, en.lt_tour3, l + ' lt_tour3 untranslated');
  }
}
// embedded STR in i18n.js must equal the locale files
const src = fs.readFileSync(path.join(__dirname, '../public/i18n.js'), 'utf8').replace(/\r\n/g, '\n');
const a = src.indexOf('const STR = ') + 'const STR = '.length;
const b = src.indexOf('};\n\n  const SUPPORTED') + 1;
const STR = JSON.parse(src.slice(a, b));
for (const l of L) assert.deepStrictEqual(STR[l], JSON.parse(fs.readFileSync(path.join(dir, l + '.json'), 'utf8')), l + ' i18n.js != locales/' + l + '.json');
console.log('i18n-parity: OK (' + keys.length + ' keys × ' + L.length + ' languages, i18n.js == locales/*.json)');
