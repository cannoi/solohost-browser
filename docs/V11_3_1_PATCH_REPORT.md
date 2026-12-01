# SoloHost Browser v11.3.1

## Done
1. **Live trackpad virtual mouse** (Chrome Remote Desktop style)
   - Virtual cursor; drag (touch/mouse) moves cursor relatively
   - Tap = left click; long-press = right click
   - After click → hidden IME field focuses → device soft keyboard
   - Hardware keyboard still works on desktop
2. **Tabs in omnibox**
   - Tab strip hidden
   - Go button replaced by tab-count badge
   - Badge opens vertical dropdown (switch / close / new tab)
   - Enter in address bar still navigates

## Not done / limits
- No CDP signal for “input focused remotely” — soft keyboard opens after every click (dismiss if unused)
- Device E2E not run in this sandbox

## Unchanged
Agent, i18n, media, workflows, architecture
