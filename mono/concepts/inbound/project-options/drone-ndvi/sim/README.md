# Drone NDVI teardown (live page, model only)

`index.html` is one offline file (~0.74 MB) built from `src/` with the `teardown` skill; `rgb.webp` and `ndvi.webp` (the team's own
orthophoto and false-colour NDVI map, cropped to its plot area) sit next to it and are loaded over http. It fills its frame and is
meant to be embedded in an `<iframe>` (embedded: no glow, at most 60 drawn frames a second, adaptive resolution, `window.__hold`
stops drawing, a plain wheel scrolls the page).

Rebuild (keeps `teardown-out/` out of the repo):

    TEARDOWN_OUT=/tmp/droneout node ~/.claude/skills/teardown/sims/build.mjs ./src && cp /tmp/droneout/dist/src.html index.html

Numeric self-test: `node src/selftest.mjs`. Every constant and its source or assumption: `src/params.js` (SOURCES).
`src/kin.js` is the flight and optics maths (no three.js), `src/machine.js` the geometry, `src/stage.js` the studio,
`src/ui.js` the bar and callouts, `src/live.js` the controller and the tour.
