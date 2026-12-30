#!/bin/sh
# Render every segment with 3 workers, then join them. Usage: video.sh [output]
D=${DIR:-out/seg}; O=${1:-out/b52-flight.mp4}; mkdir -p $D; rmdir $D/*.lock 2>/dev/null
for i in 1 2 3; do node render.mjs video & done; wait
[ $(ls $D/??.mp4 | wc -l) = 46 ] || { echo "segments missing"; exit 1; }
for i in $D/??.mp4; do echo "file '$PWD/$i'"; done > $D/list.txt
ffmpeg -v error -y -f concat -safe 0 -i $D/list.txt -c copy -movflags +faststart $O && ffprobe -v error -show_entries stream=width,height,nb_frames,duration -of csv $O
