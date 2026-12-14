---
paths:
  - "js/**"
  - "index.html"
  - "vercel.json"
  - "sw.js"
---

# Child data and privacy (the data-ownership rule for this repo)

This is a child's practice site. Who owns what is simple, and the rules below stop a feature quietly changing that.

## Who owns what

| Data | Owner | How it is reached |
|---|---|---|
| Everything about a learner: name, levels, answers, progress log, rewards, preferences | The browser on the learner's device (`localStorage`, one key, see `js/app.js` `KEY`) | Only through the app's own load, save and migration code in `js/app.js` |
| The backup file | The parent, as a download | `js/backup.js` (preview, add, replace; it cleans what it reads) |
| Page-view counts on the public site | Vercel Web Analytics | `js/analytics.js` only; never sees a learner |

There are no accounts, no server, no sibling repositories and no external data services. Accounts and sync are deliberately deferred (see `ROADMAP.md`).

## Rules

1. **Nothing about a learner leaves the device.** No request carries a name, answer, level or progress. `connect-src 'self'` in `vercel.json` enforces it; do not loosen it.
2. **No third-party scripts, fonts, images or trackers.** Fonts are bundled. Anything new must work from `file://` and with the network off.
3. **No custom analytics events.** `js/analytics.js` loads only on `*.vercel.app`, never from a file, `localhost` or a home network, never with Do Not Track, and the site works if it is blocked. `tests/browser/specs/privacy.js` proves it; extend it if you touch it.
4. **New saved data goes in the existing store.** Add it to the one `localStorage` object with a default in `withDefaults`, and migrate old saves: a learner who used the site last month must open it today with nothing lost. Never add a second storage key.
5. **Backup and restore must know about it.** Anything new that is saved is part of the backup file and is cleaned on restore (`js/backup.js`). A restore must reject a damaged file, not crash.
6. **Damaged or missing storage must not break the site.** Private mode, a full disk and a corrupted save all fall back to a fresh start with the page still working.
7. **First-try answers stay apart from answers after help.** Help must never inflate a level, a streak or a "mastered" label. Small samples are labelled "early indication".
8. **Wording is kind.** No shame for a wrong answer, no countdown pressure the parent has not switched on.
