# SoloHost Browser v11.1.1 — Follow-up Report

**Date:** 2026-11-28

## User-reported issues
1. **Website not loading** — Investigated agent wait paths. Hardened `lib/wait-stable.js` (defensive evaluate, shorter cap, Promise.race). Main tab navigate path does not use waitStable; if load still fails, check Docker/Chromium/proxy env (not reproducible in syntax-only sandbox).
2. **UI language only EN/VI** — Fixed. Toolbar + menu cycle 8 languages; SoloI18n packs applied; RTL for `ar`.

## Additional completed this pass
- Parallel pure-read actions in backend-agent when safe
- Intent multilang test file 30/30 pass
- package 11.1.1, CHANGELOG, verify green

## Still outstanding (same as v11.1.0 report)
- Full perf-bench on Chromium
- Event-driven DAG / adaptive concurrency / queue priority Live vs agent
- `/api/intent` + remove client regex
- Virtual mouse, true device-scale zoom, IME text box, first-run Live tour
