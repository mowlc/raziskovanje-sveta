#!/usr/bin/env bash
set -euo pipefail

# Use a fresh directory so a previous build cannot leak into this release.
mkdir _site
cp index.html styles.css app.js atlas.mjs interactions.mjs landmarks.mjs media.mjs player.mjs _site/
git ls-files -z -- ':(icase)original-assets/*.dib' ':(icase)original-assets/*.ani' ':(icase)original-assets/*.wav' |
  tar -cf - --null -T - | tar -xf - -C _site
test -s _site/original-assets/TITLE/titl1m.dib
test -s _site/original-assets/LOGIN/LOGIN2P.DIB
