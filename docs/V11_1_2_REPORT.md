# SoloHost Browser v11.1.2 — Critical mount fix

## Root cause of "cannot browse"
`settings: app_mount_failed` came from `server.js`: when `require('./server-app').mount(...)` throws (or file is empty), `expressApp` stays null and every `/api/*` returns HTTP 503 with `error: "app_mount_failed"`.

In the previous zip, **`server-app.js` was 0 bytes** (corruption during packaging/copy). Restored from original upload (66329 bytes). `module.exports.mount` is present again.

## Live message
"Open a page first, then enable Live." appears when no bridge session exists (no tab/page yet). After mount is fixed, opening a URL creates a session; Live can connect. Message now goes through i18n.

## Verify
`npm run verify` includes empty-file guard + require `server-app` → PASSED.

## Unchanged by design
All prior 11.1.0/11.1.1 features kept. No unrelated modules rewritten.
