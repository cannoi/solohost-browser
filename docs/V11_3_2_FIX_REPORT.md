# SoloHost Browser v11.3.2 — fix tabs + Live trackpad

## Root causes fixed
1. **Live:** `SoloLiveTools` pad was still attached on enableLive and conflicted with the trackpad virtual mouse (events / cursor / click path). Disabled LiveTools attach; SoloHostLiveView owns input.
2. **Live coords:** Cursor/page mapping ignored `object-fit: contain` letterboxing — fixed with containRect.
3. **Tabs:** Dropdown was clipped by omnibox height; now reparented to `document.body` with `position: fixed` under the count button. Tab strip forced hidden via CSS.

## Behaviour
- Live: drag = move cursor, tap = left click, long-press = right click, then device keyboard; hardware keys work.
- Tabs: count badge in omnibox → vertical list (switch / close / new).

## GitHub Actions note
The Actions annotation with request ID F042:… is a **GitHub platform** intermittent error, not an app source bug. Re-run the workflow when https://githubstatus.com is green.
