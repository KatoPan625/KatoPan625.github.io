# Pan’s Market

Static site served by GitHub Pages from `main`. No build step, dependencies or test runner. A push to `main` goes live at https://katopan625.github.io.

Open `index.html` directly or run `python -m http.server 4173 --bind 127.0.0.1` and visit http://127.0.0.1:4173. DESIGN.md records the concept.

## Vietnam time and seasonal previews

The inline script in index.html uses Intl with `Asia/Ho_Chi_Minh` before paint. Test a fixed local hour from 0 to 23 by adding `?hour=6` before the hash, for example `index.html?hour=6#docsheet`. Remove the parameter to resume the clock. Invalid values use live time.

| Vietnam hours | Preview | Scene | Theme |
| --- | --- | --- | --- |
| 05–09 | `?hour=6` | Morning | Light |
| 10–16 | `?hour=12` | Noon | Light |
| 17–18 | `?hour=17` | Dusk | Dark |
| 19–23 and 00–04 | `?hour=22` | Night | Dark |

The theme button remembers an override across visits and previews. Forced daylight uses noon and forced darkness uses night when the hour calls for the opposite theme. Selecting the hour’s matching theme restores automatic mode. For a clean preview, start with no `theme` entry in local storage. The visible market checks each hour and catches up on return.

The skin uses the visitor’s local date independently of the hour preview. Christmas lasts until 1 January 2027, when Lunar New Year becomes the default. The button cycles through Christmas, Lunar New Year and off. Returning to the date default clears the saved skin.

## Editing and script order

- Keep the shop names, article IDs, links and drawing order in index.html aligned. Preserve the sample-data notes beside the demos. Keep the role in line with the GitHub profile (`KatoPan625/KatoPan625`, `README.md`).
- gl.js supplies WebGL2 helpers, the motion preference and the shared market clock. Register market animation with `marketMotion.add`. It caps updates at about 30 per second and pauses for hidden tabs, offscreen markets, open dialogs and reduced motion. Draw the still pose at setup.
- market.js caches the sky and river separately from the skyline, rail and pavement. It also paints the lettering, icons, stalls, lamps and settled snow. Use the sky canvas dimensions for scenery coordinates.
- mascots.js draws Claude Code, Codex and Antigravity as pixel sprites. Keep the arch, greetings and seasonal outfits. Update the guide mapping and quoted project excerpts if shop order or copy changes. Narrow screens follow the active stall.
- field.js handles Network Quality Map and its SVG fallback. scenes.js runs Student OS, Dev Command Center, ReceiptLens and the backend diagram.
- script.js manages theme, the next hour boundary, DocSheet, swipe and keyboard input, the project directory and hash routing into one native dialog.
- season.js runs three depths of snow at night, petals in both themes and dark-theme fireworks between the sky and skyline. Keep bursts at least one second apart. life.js caches the pedestrian, motorbike, boat and cat poses. Keep the cat button separate from project links.

Check both skins and themes at 1440×900 and 390×844, plus layout at 360 and 1920 pixels. Try quick stall changes, swipe then tap, the cat, project URLs, Back, Escape and visible keyboard focus. Test without WebGL2 and with reduced motion. Dialog demos may play once on first view when motion is allowed.
