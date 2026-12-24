# Portfolio

Static one-page site served by GitHub Pages from `main`. No build step, no dependencies, no tests.

- Run locally: `python -m http.server 4173 --bind 127.0.0.1`, then open http://localhost:4173.
- A push to `main` goes live at https://katopan625.github.io.
- Dark is the default theme whatever the OS setting; light only applies when the visitor picks it.
- Glass is only for things you can press (nav, buttons, links styled as buttons) and the bars that sweep across on a theme change and in the DocSheet demo. Content stays flat.
- Refraction (`script.js`) uses an SVG filter inside `backdrop-filter`, which only Chromium renders. Other browsers get the blurred glass in `styles.css`, so check both.
- Keep the wording in line with the GitHub profile card (`KatoPan625/KatoPan625`, `assets/profile.svg`).
