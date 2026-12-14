---
paths:
  - "sw.js"
  - "index.html"
  - "manifest.webmanifest"
  - "js/**"
  - "css/**"
  - "fonts/**"
  - "icons/**"
---

# Offline and install (service worker)

- Once opened, the site must work with the network off. Every file the page loads is in `PRECACHE` in `sw.js`.
- **When you add, rename or remove a file the app loads: update `PRECACHE` and bump `VERSION`** so older saved copies are cleared. `tests/pwa.test.js` fails if the list and the files on disk disagree.
- The service worker never handles `/_vercel/` or another origin, and `sw.js` itself is served with `max-age=0, must-revalidate` (`vercel.json`). Do not change either.
- A new version is picked up the next time the site is opened online. A change that alters the saved data's shape must still load for a learner whose old copy is cached.
- `tests/browser/specs/pwa.js` switches the network off and checks the learner is remembered. Extend it for any new offline behaviour.
