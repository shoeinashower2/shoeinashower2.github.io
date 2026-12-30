#!/bin/sh
# usage: ./finish.sh out.mp4 [voice.mp3 cues.json]   (needs out/frames from render.js)
set -e
cd_dir=$(dirname "$0"); dest=$1; shift
python3 "$cd_dir/audio.py" "$cd_dir/out/sound.wav" "$@"
[ -f "$cd_dir/out/video.mp4" ] || ffmpeg -v error -framerate 30 -i "$cd_dir/out/frames/f%05d.jpg" -c:v libx264 -preset slow -crf 21 -maxrate 8M -bufsize 16M -pix_fmt yuv420p "$cd_dir/out/video.mp4"
ffmpeg -v error -y -i "$cd_dir/out/video.mp4" -i "$cd_dir/out/sound.wav" -c:v copy -af "volume=4dB,alimiter=limit=0.84:level=false" -ar 48000 -c:a aac -b:a 192k -movflags +faststart "$dest"
