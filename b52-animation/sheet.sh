#!/bin/sh
# Contact sheet from the bomb bay stills
cd out && ffmpeg -v error -y $(for t in 17 18 19.5 21.5 23.2 25; do echo -i still-${t}s.png; done) -filter_complex "[0][1][2]hstack=3[a];[3][4][5]hstack=3[b];[a][b]vstack,scale=2400:-1" sheet.png
