# Design layer

The look of the site is `css/style.css`, `css/font.css` and `css/font-readable.css`. Mocks and new screens use its CSS variables **by name**, never copied values, so both themes (light, dark) and the text size and font preferences keep working.

Read these before designing a screen:

- Variables: the `:root` and `[data-theme="dark"]` blocks in `css/style.css`.
- Shell: `index.html` (sidebar menu, `#app` content area, phone menu that slides in).
- Tone: kind and short. A wrong answer is never shamed. Child screens are big, plain and touch friendly (targets 44px or more); parent screens may be denser.
- Minimum widths: 320px phone, tablet, laptop. Nothing scrolls sideways.
- Names, copy and numbers in mocks are dummy: a learner called Mia, made-up scores.
- Font: Figtree (bundled), with a readable alternative the parent can choose.
