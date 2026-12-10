# Quantum-computer teardown (generic IBM-style, live page)

`index.html` is one offline file (~0.8 MB), built from `src/` with the `teardown` skill. It fills its frame, so it embeds in an `<iframe>`.
Themes: `?theme=dark` (default) or `?theme=light`, or the toggle on the page.

Rebuild (keeps `teardown-out/` out of the repo):

    TEARDOWN_OUT=/tmp/qcout node ~/.claude/skills/teardown/sims/build.mjs ./src && cp /tmp/qcout/dist/src.html index.html

Numeric self-test of the physics and the dBm budget: `node src/selftest.mjs`.

Source of every number: the "Sources & assumptions" button on the page, and `src/params.js` (tags: src / typ / asm).
`src/kin.js` is the maths (no three.js), `src/machine.js` the geometry, `src/stage.js` the studio, `src/ui.js` the console, `src/live.js` the controller and tour.
