# B-52 reel: Operation "Secret Squirrel", 16–17 January 1991

A 51-second vertical reel (1080×1920, 30 fps) drawn entirely in code with Three.js. All models, clouds, terrain,
explosions and sound are procedural. Country borders come from Natural Earth (`world-atlas`).

- `PROMPT.md`: the improved prompt
- `index.html`: live preview, needs a local web server and a GPU
- `render.mjs`: frame-exact renderer (Playwright)
- `sound.py`: synthesised soundtrack

    npm i playwright
    for w in 0 1 2 3; do node render.mjs out video 30 $w 4 & done; wait
    python3 sound.py s.wav
    ffmpeg -framerate 30 -i out/%05d.jpg -i s.wav -c:v libx264 -crf 19 -pix_fmt yuv420p -c:a aac -shortest reel.mp4

## Sourced
7 B-52Gs from Barksdale; 39 AGM-86Cs carried, 35 launched, 4 not; launch about 100 miles south of the Iraqi border;
8 targets including power plants at Mosul and a telephone exchange in Basra; about 35 hours and 14,000 miles.

## Simplified
Daylight, exact route, launch spacing, site layouts, missiles per target and the six unnamed target positions.
The 450-mile figure is measured from an approximate launch point.

Voiceover: `voiceover-brian.mp3` (ElevenLabs, Brian), placed on the shots by `voice_mix.py`. Script in `VOICEOVER.txt`.
