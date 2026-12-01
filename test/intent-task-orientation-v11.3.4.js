'use strict';
const assert = require('assert');
const c = require('../lib/intent/classify');
const taskCases = [
  ['Could you investigate the latest Pi Network roadmap across official websites?', 'en'],
  ['Bạn kiểm tra và xác minh các cập nhật Pi Network từ nhiều nguồn chính thức giúp mình', 'vi'],
  ['请调查并核实 Pi Network 的最新官方更新', 'zh'],
  ['Investiga y verifica las últimas actualizaciones oficiales de Pi Network en varios sitios', 'es'],
  ['Kannst du die neuesten offiziellen Pi Network Updates auf mehreren Websites überprüfen?', 'de'],
  ['Peux-tu vérifier les dernières mises à jour officielles de Pi Network sur plusieurs sites web ?', 'fr'],
  ['Tolong selidiki dan verifikasi pembaruan resmi Pi Network dari beberapa situs', 'id'],
  ['Pi Network の最新公式情報を複数のサイトで調査して確認してください', 'ja'],
  ['Pi Network의 최신 공식 업데이트를 여러 웹사이트에서 조사하고 검증해 주세요', 'ko']
];
for (const [text, lang] of taskCases) {
  const r = c.classifyTier1(text);
  assert.strictEqual(r.kind, 'TASK', `${lang}: expected TASK, got ${r.kind} (${r.reason})`);
  assert.strictEqual(r.language, lang, `${lang}: language identification mismatch`);
}
const chatCases = [
  'Can you explain how Pi Network consensus works?',
  'Bạn giải thích cơ chế đồng thuận của Pi Network được không?',
  '请解释 Pi Network 的共识机制。'
];
for (const text of chatCases) assert.strictEqual(c.classifyTier1(text).kind, 'CHAT', 'knowledge question should remain CHAT');
console.log(`intent-task-orientation-v11.3.4: OK (${taskCases.length} multilingual tasks + ${chatCases.length} knowledge questions)`);
