# Bomber reel

A 51 s 1080x1920 reel, rendered entirely in code with Three.js (January 1991 B-52G cruise missile strike,
simplified reconstruction; unnamed targets and flight paths are illustrative).

    npm install
    node render.js stills 2.0,24.2 out/stills     # single frames (times in seconds)
    node render.js frames 0 1530 out/frames       # every frame as JPEG, resumable

Needs Node, Playwright with Chromium (software WebGL is enough) and ffmpeg.
    ./finish.sh out/reel.mp4                       # music and effects only
    ./finish.sh out/reel.mp4 voice.mp3 cues.json   # with narration; cues are [start, end, video_time] per line

Timeline and shots are in `src/main.js`; the soundtrack is synthesised by `audio.py`.
