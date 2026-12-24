# Portfolio

Static one-page site served by GitHub Pages from `main`. No build step, no dependencies, no tests.

Scripts load in this order and share globals: `gl.js` (WebGL2 helpers, draw loop), `name.js` (glass name), `field.js` (hexagons: hero and Network Quality Map), `scenes.js` (demos in the project cards, solids in the Toolkit), `script.js` (theme, project pages, navigation, Liquid Glass), `season.js` (seasonal skins: button, snow, petals), `trees.js` (beside Contact: pine and snowman, or mai and peach tree; the ground under them, snow or tiles, is CSS).

- Run locally: `python -m http.server 4173 --bind 127.0.0.1`, then open http://localhost:4173.
- A push to `main` goes live at https://katopan625.github.io.
- Dark is the default theme whatever the OS setting; light only applies when the visitor picks it.
- Glass is only for things you can press (nav, buttons, links styled as buttons) and the bars that sweep across on a theme change and in the DocSheet demo. Content stays flat.
- Refraction (`script.js`) uses an SVG filter inside `backdrop-filter`, which only Chromium renders. Other browsers get the blurred glass in `styles.css`, so check both.
- Scenes draw only while something moves, run once by themselves when first seen, then wait for a press. Under reduced motion nothing plays by itself. Without WebGL2 the plain text and SVG artwork stay.
- Skins (`data-skin` on `<html>`): `christmas`, `newyear` or none. The date sets the default (`seasonNow` in `index.html`: Christmas, then New Year from 1 January 2027) and the visitor can change it. Snow falls only on the dark theme. Snow or petals are the only thing that keeps moving, and they stay still under reduced motion. The agents' costumes are in the Toolkit shader in `scenes.js`.
- Demo data is made up; the line under each scene says so.
- Project pages are the cards themselves, moved into `dialog.case` at `#<card id>`. Edit a project in one place, its card.
- Keep the role in line with the GitHub profile (`KatoPan625/KatoPan625`, `README.md`).
