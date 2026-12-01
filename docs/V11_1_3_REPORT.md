# SoloHost Browser v11.1.3

## Done
1. **Multilang Browser Agent intent** — client + server aligned; `/api/intent`; expanded verbs/scripts.
2. **Language dropdown** — vertical list on toolbar and menu (8 languages).
3. **UI polish** — chrome spacing, dropdown panel, Go accent, mobile/RTL.

## Not done (unchanged scope)
- Full event-driven DAG / adaptive concurrency
- Virtual mouse, true zoom, IME box, Live first-run tour
- Removing all remaining hardcoded en/vi strings deep in applyLang (dropdown + SoloI18n cover primary chrome)

## Verify
`npm run verify` PASSED (empty-file guard, syntax, requires, intent smoke).
