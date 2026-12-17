# Prototype: a "why" for column addition and subtraction

**Approved direction: Basic** (2026-12-17). Static HTML and CSS, no JavaScript, dummy data (a learner called Mia). Open the pages straight from the folder; they link the real `css/style.css`. The static pages are light; in dark mode the real site sets `data-theme="dark"` on `<html>` with JavaScript.

**Why Basic:** the slip line and its tip use exactly the markup the word-problem "why" already has, so the change is one sentence and one tip in the places that already explain a stuck skill. The Enhanced direction (a "What her wrong answers looked like" strip with counts per slip and a folded worked example) would display data the spec stores but does not show, and it is the follow-up idea `why-slips-panel`.

| Page | Shows | Illustrates |
|---|---|---|
| `basic/BasicMain.html` | A skill page with the line, its tip and the early-indication tag | AC-16, AC-18, AC-19 |
| `basic/BasicStuck.html` | The journey's stuck list: one skill with the line, one with no line because no slip is at least half | AC-17, AC-18 |
| `basic/BasicNext.html` | "What to do next" and the Parent view's recommended-next card | AC-18 |
| `basic/BasicReport.html` | The printed one-page report: the line in the stuck list, the tip only under the suggested next step | AC-18 |
| `basic/BasicEmpty.html` | Too few labelled slips (no line), and a learner with no column practice or an old save | AC-13, AC-17 |
| `basic/BasicWordings.html` | The four slips with their exact line and tip | AC-16 |

Not shown, because they have no visual state: AC-01 to AC-12 (the classifier, recording and backup) and AC-20 (accessibility is checked by axe on the real screens). A note on `BasicEmpty.html` that nothing is shown "because the pattern is not clear" is a prototype annotation only; the product shows nothing.
