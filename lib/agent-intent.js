'use strict';
/**
 * SoloHost Browser v11.1.0 — Intent classifier facade
 * Delegates to lib/intent/classify.js (single source of truth).
 * Keeps previous export shape for backward compatibility.
 */
const {
  classifyIntentSync,
  classifyTier1,
  detectScriptLang,
  normalize
} = require('./intent/classify');

// Re-export helpers that older code may still call
function isAgentBrief(text) {
  const t = normalize(text);
  if (t.length > 500) return true;
  if (/role\s*:|goal\s*:|step-by-step instructions|required output format|guardrails/i.test(t)) return true;
  if (/(?:hãy thực hiện|hay thuc hien|thực hiện ngay|execute now|run this task|bắt đầu ngay)/i.test(t)) return true;
  return false;
}

function isQuickLookup(text) {
  const r = classifyIntentSync(text);
  return r.kind === 'QUICK_LOOKUP';
}

function isTask(text) {
  const r = classifyIntentSync(text);
  return r.kind === 'TASK';
}

function isChat(text) {
  const r = classifyIntentSync(text);
  return r.kind === 'CHAT';
}

/**
 * @returns {{ kind: 'CHAT'|'QUICK_LOOKUP'|'TASK', reason: string, language?: string, confidence?: number }}
 */
function classifyIntent(text) {
  return classifyIntentSync(text);
}

module.exports = {
  classifyIntent,
  isTask,
  isQuickLookup,
  isChat,
  isAgentBrief,
  normalize,
  detectLanguage: detectScriptLang,
  classifyTier1
};
