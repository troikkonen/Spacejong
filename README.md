# Spacejong

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Mahjong-solitaire-style tile matching with planet and moon tiles. Tap two matching free tiles to clear them.
A tile is free when nothing sits on it and its left or right side is open.

- index.html: the whole game in one file (for a website). artifact.html: the same page without the html/head/body skeleton, for a claude.ai artifact.
- Build: `python3 tools/build.py` (src/page.tpl.html with /*CORE*/ = src/core.js, /*SOUND*/ = src/sound.inc, /*ASSETS*/ = assets/*.webp as data URIs).
- Assets: `python3 tools/make_assets.py` makes 128 px tile pictures from ../gravsling/assets (credits in the About sheet and Gravsling's README).
- Boards (src/core.js BOARDS): Moon 64 tiles / 16 kinds, Ring 76 / 19, Rocket 76 / 19, Twin Suns 92 / 23, Galaxy 96 / 24. Layers are rows of '#', placed in half-tile steps.
- Every deal can be cleared: dealSolvable() plays the game backwards (takes random free pairs off a full board) and gives each removed pair matching faces.
  Shuffle re-deals the remaining tiles the same way, seeded by deal seed + shuffle number, so a friend's shuffles match yours.
- Hint (bestHint) picks a free pair after which the board can still be cleared (budgeted depth-first search with safe-move pruning; a second, time-capped look when the first can't tell).
- Colour-blind friendly: every kind has its own dark symbol under the picture (KINDS in core.js), checked with tools/cvd.py
  (deuteranopia and protanopia simulation). Picked = lifted with a blue and white ring; hint = yellow ring and pointer; covered tiles darken (setting).
- Time = clock + 10 s per shuffle + 5 s per hint or undo. Best per board in localStorage spacejong.best (falls back to old orbitmatch.* keys).
- Challenge a friend: `#vs=NAME~SECONDS~SHUFFLES~HELPS~SEED36~BOARD` deals the same board and seed and compares times. No server, so a link can be edited by hand.
  SITE in the template is https://spacejong.stooplight.com/ (not set up yet).
- Sound: same engine as Gravsling and Stack Attack; stops when the page is hidden; comes back on the next tap.
- #auto plays itself (for recording clips).
- Checks: tools/test.js (200 deals per board, all cleared by following hints; shuffles clearable), tools/render.js (real canvas frames with @napi-rs/canvas),
  tools/domtest.js (jsdom: every button, sheet and a challenge round trip), tools/cvd.py.

Live at https://spacejong.stooplight.com/

## License

MIT — see [LICENSE](LICENSE).

The MIT license covers the game itself. The planet pictures in `assets/` (and inlined in `index.html`) are made from Gravsling's maps, which keep their own terms:

- **CC0 1.0** (from the [CosmoScout VR](https://github.com/cosmoscout/cosmoscout-vr) project): Io, Titan, Triton, Ceres, Vesta and Charon (USGS Astrogeology Science Center), Ganymede (Hermes), and Enceladus and Pluto (NASA).
- **[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)** (from CosmoScout VR): Europa and Callisto (John van Vliet), and Saturn, Uranus and Neptune (Solar System Scope). Kepler-16b is made from the Saturn map, so the same terms apply to it.
- **three.js examples** (NASA-derived, distributed under [three.js](https://github.com/mrdoob/three.js)'s MIT license): Earth and the Moon.
- **Planet Pixel Emporium** (via the [threex.planets](https://github.com/jeromeetienne/threex.planets) project): Mars, Jupiter, Venus, Mercury and the Sun, plus the black hole and the blue star made from those maps. These stay under [Planet Pixel Emporium](http://planetpixelemporium.com/planets.html)'s own terms and are not covered by the MIT license.
