# Portfolio

Static one-page site served by GitHub Pages from `main`. No build step, no dependencies, no tests.

Scripts load in this order and share globals: `gl.js` (WebGL2 helpers, draw loop), `name.js` (glass name), `field.js` (hexagons: hero and Network Quality Map), `scenes.js` (demos in the project cards), `script.js` (theme, project pages, navigation, Liquid Glass).

- Run locally: `python -m http.server 4173 --bind 127.0.0.1`, then open http://localhost:4173.
- A push to `main` goes live at https://katopan625.github.io.
- Dark is the default theme whatever the OS setting; light only applies when the visitor picks it.
- Glass is only for things you can press (nav, buttons, links styled as buttons) and the bars that sweep across on a theme change and in the DocSheet demo. Content stays flat.
- Refraction (`script.js`) uses an SVG filter inside `backdrop-filter`, which only Chromium renders. Other browsers get the blurred glass in `styles.css`, so check both.
- Scenes draw only while something moves, run once by themselves when first seen, then wait for a press. Under reduced motion nothing plays by itself. Without WebGL2 the plain text and SVG artwork stay.
- Demo data is made up; the line under each scene says so.
- Project pages are the cards themselves, moved into `dialog.case` at `#<card id>`. Edit a project in one place, its card.
- Keep the role in line with the GitHub profile (`KatoPan625/KatoPan625`, `README.md`).
