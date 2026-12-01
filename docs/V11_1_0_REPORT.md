# SoloHost Browser v11.1.0 — Upgrade Report

**Date:** 2026-11-28  
**Baseline:** v11.0.2 (zip provided)  
**Target:** v11.1.0 per upgrade prompt

## Environment limits
- Sandbox has no Chromium / Playwright browser binary and no Docker runtime for full E2E or perf-bench.
- All conclusions marked "code-level" or "verify passed" are from node --check, require(), and unit smoke tests.
- Real wall-clock perf and Live coordinate tests must be re-measured on a machine with Chromium.

## Bước 0 — Chặn lỗi nền

| Item | Status | Notes |
|------|--------|-------|
| agent-intent patterns | N/A on this baseline | Lean agent-intent already present; replaced with unified lib/intent/classify.js that never throws. |
| live-stream attachCdp | OK | Function exists and is exported. |
| browser-agent const action | Fixed | Changed to let + warn log. |
| verify gate | Added | npm run verify PASSED. |

## Bước 1 — Đo điểm nghẽn
CHƯA LÀM (cần Chromium/Docker).

## Bước 2 — Tối ưu tốc độ

| Item | Status |
|------|--------|
| 2.1 Conditional waitStable | Done (lib/wait-stable.js) |
| 2.2 Parallel read-only actions | Chưa |
| 2.3 Event-driven runDag | Chưa |
| 2.4 Queue priority | Chưa |
| 2.5 Prefetch while LLM | Chưa |
| 2.6 Crawler MAX_JOBS | Chưa |

## Bước 3 — Intent đa ngôn ngữ
- lib/intent/classify.js: Done (tier-1 + optional LLM, script detection, never throw)
- Client ai-panel.js still has own regex: Partial
- Full 25-lang golden: Partial (smoke + fuzz)

## Bước 4 — UI languages
- Full 68 keys for en, vi, zh, es, fr, pt, hi, ar: Done
- RTL Arabic: Done
- Auto navigator.language: Done

## Bước 5 — Live tools
Mostly Chưa (virtual mouse, true zoom, IME box, tour). Agent lock already present.

## Bước 6
package.json 11.1.0, CHANGELOG, this report, verify green. No new password/DRM paths.

## ĐÃ LÀM
- P0 const-action fix
- Unified never-throw multilang intent
- Shared conditional waitStable + networkidle mitigation
- Full i18n 8 locales + RTL
- npm run verify
- Version / CHANGELOG / report

## CHƯA LÀM
- perf-bench + parallel/DAG/scheduler rewrite
- Wire /api/intent and remove client regex
- 25-language golden file
- Virtual mouse, true zoom, IME, first-run tour
- Adaptive concurrency / queue priority / crawler

## Verify
npm run verify → PASSED
