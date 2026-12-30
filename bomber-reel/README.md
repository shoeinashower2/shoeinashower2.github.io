# Bomber reel

A 51 s 1080x1920 reel, rendered entirely in code with Three.js (January 1991 B-52G cruise missile strike,
simplified reconstruction; unnamed targets and flight paths are illustrative).

    npm install
    node render.js stills 2.0,24.2 out/stills     # single frames (times in seconds)
    node render.js frames 0 1530 out/frames       # every frame as JPEG, resumable

Needs Node, Playwright with Chromium (software WebGL is enough) and ffmpeg.
Timeline and shots are in `src/main.js`. Audio is not built yet.
