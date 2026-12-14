# Prototype: What counts panel

**Approved direction: Basic** (2026-12-14), with the corrected nine-row wording re-approved by the owner (2026-12-14). Static HTML and CSS, no JavaScript, dummy data (a learner called Mia). Open the pages straight from the folder; they link the real `css/style.css`. In dark mode the real site sets `data-theme="dark"` on `<html>` with JavaScript; the static pages are light unless that attribute is added.

**Why Basic:** it matches the spec exactly, stays readable and accessible at 320px as a plain list, and adds no content that needs its own wording test. The Enhanced direction (a table plus a folded worked example of a stopped round) was not chosen; the worked example is a possible later idea.

| Page | Shows | Illustrates |
|---|---|---|
| `basic/BasicMain.html` | The Parent view Progress tab: the existing Coins panel, then the new "What counts" panel with nine rows (by kind of activity) | AC-01 to AC-09, AC-12 |
| `basic/BasicEmpty.html` | A brand-new learner (no progress). The panel is identical; a damaged or missing save looks the same | AC-01 |
| `basic/BasicPointer.html` | The Coins fold and the Levels fold open, each ending with the pointer sentence (bold in the mock only, so it is easy to find) | AC-11 |

Not shown, because they have no visual state of their own: AC-10 (wording proved against behaviour) and AC-13 (nothing saved).

The rows were corrected after spec review (written by kind of activity, with a Skill stars row and an Other activities row added) and the mock updated to match.
