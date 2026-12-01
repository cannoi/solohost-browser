'use strict';
const assert = require('assert');
const { buildAgentReport } = require('../lib/agent-report');
const expected = { vi: 'Báo cáo Browser Agent', ja: 'Browser Agent レポート', id: 'Laporan Browser Agent', bn: 'Browser Agent প্রতিবেদন', de: 'Browser-Agent-Bericht', hi: 'Browser Agent रिपोर्ट', ar: 'تقرير Browser Agent', tr: 'Browser Agent Raporu', ru: 'Отчёт Browser Agent' };
for (const [lang, title] of Object.entries(expected)) {
  const report = buildAgentReport({ id: 'lang-' + lang, lang, message: 'summary', history: [], errors: [] });
  assert.ok(report.markdown.startsWith('# ' + title), lang + ' report title language mismatch');
}
console.log('[PASS] multilingual Agent report language');
