#!/bin/sh
# Contact sheet from the six default stills
cd out && ffmpeg -v error -y $(for t in 2 8 12.5 20.5 27 32; do echo -i still-${t}s.png; done) -filter_complex "[0][1][2]hstack=3[a];[3][4][5]hstack=3[b];[a][b]vstack,scale=2400:-1" sheet.png
