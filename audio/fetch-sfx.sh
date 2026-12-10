#!/usr/bin/env bash
set -euo pipefail

mkdir -p assets/sfx

node scripts/cinecode/sfx.mjs get --url "https://cdn.freesound.org/previews/270/270589_3094998-hq.mp3" --out assets/sfx/anvil_hit.wav
node scripts/cinecode/sfx.mjs get --url "https://cdn.freesound.org/previews/568/568786_1650856-hq.mp3" --trim 0:3.5 --out assets/sfx/metal_clang.wav
node scripts/cinecode/sfx.mjs get --url "https://cdn.freesound.org/previews/234/234782_3501487-hq.mp3" --out assets/sfx/steam_hiss.wav
node scripts/cinecode/sfx.mjs get --url "https://cdn.freesound.org/previews/269/269667_3781640-hq.mp3" --trim 0:8 --out assets/sfx/hydraulic_air.wav
node scripts/cinecode/sfx.mjs get --url "https://cdn.freesound.org/previews/134/134908_2464429-hq.mp3" --out assets/sfx/wind_storm.wav
node scripts/cinecode/sfx.mjs get --url "https://cdn.freesound.org/previews/29/29530_1407-hq.mp3" --trim 0:12 --out assets/sfx/wind_whistle.wav
node scripts/cinecode/sfx.mjs get --url "https://cdn.freesound.org/previews/414/414710_6068704-hq.mp3" --out assets/sfx/morning_birds.wav
node scripts/cinecode/sfx.mjs get --url "https://upload.wikimedia.org/wikipedia/commons/2/21/Shallow_small_river_with_stony_riverbed.ogg" --trim 0:14 --out assets/sfx/river_water.wav
