#!/bin/bash
# CPU render of SpoonShort at 1080x1920 in 4 parts (each kept as it finishes), then joined and muxed with audio/mix.wav.
cd "$(dirname "$0")/.."
P=out/parts; mkdir -p $P
RANGES=("0-449" "450-899" "900-1349" "1350-1799")
i=0
for r in "${RANGES[@]}"; do
  f=$P/part$i.mp4
  if [ -s $f ]; then echo "skip $f"; i=$((i+1)); continue; fi
  echo "[$(date +%T)] part $i frames $r"
  npx remotion render src/index.ts SpoonShort $f.tmp.mp4 --codec h264 --crf 17 --gl=swangle --frames=$r --concurrency=4 --timeout=300000 --log=error || { echo "FAILED part $i"; exit 1; }
  mv $f.tmp.mp4 $f; echo "[$(date +%T)] done part $i"; i=$((i+1))
done
printf "file 'part%d.mp4'\n" 0 1 2 3 > $P/list.txt
ffmpeg -y -v error -f concat -safe 0 -i $P/list.txt -map 0:v:0 -c copy out/video.mp4 || exit 1
ffmpeg -y -v error -i out/video.mp4 -i ../audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart "out/I Got the Weakest Power - Spoon.mp4" || exit 1
echo "[$(date +%T)] ALL DONE"
