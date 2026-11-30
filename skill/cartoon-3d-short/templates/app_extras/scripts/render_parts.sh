#!/bin/bash
# Render TypoShort 2K in 4 parts (each saved as it finishes), then join with a stream copy.
cd ~/typo-short/app
export TEMP=/tmp TMP=/tmp
P=out/typo/parts; mkdir -p $P
RANGES=("0-489" "490-979" "980-1469" "1470-1964")
i=0
for r in "${RANGES[@]}"; do
  f=$P/part$i.mp4
  if [ -s $f ]; then echo "skip $f"; i=$((i+1)); continue; fi
  echo "[$(date +%T)] part $i frames $r"
  npx remotion render src/index.ts TypoShort $f.tmp.mp4 --codec h264 --crf 16 --scale 1.3333333333333333 --gl=swangle --frames=$r --log=error || { echo "FAILED part $i"; exit 1; }
  mv $f.tmp.mp4 $f
  echo "[$(date +%T)] done part $i"
  i=$((i+1))
done
printf "file 'part%d.mp4'\n" 0 1 2 3 > $P/list.txt
ffmpeg -y -v error -f concat -safe 0 -i $P/list.txt -map 0:v:0 -c copy out/typo/video.mp4 || exit 1
echo "[$(date +%T)] joined"; ffprobe -v error -count_packets -select_streams v:0 -show_entries stream=width,height,nb_read_packets -of csv=p=0 out/typo/video.mp4
