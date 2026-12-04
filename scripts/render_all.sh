#!/usr/bin/env bash
# 整片渲染 + 合成 + 校验：render_all.sh <集目录> <端口> [分段数=CPU 核数] [fps=60]
#   只重渲某几段：ONLY="2 5" render_all.sh ...（局部修改只重渲受影响的段，省算力）
#   跳过音效重算：NOSFX=1
# 产出：<集目录>/成片.mp4、cs/sheet_*.jpg（每 0.5s 一格联系表）、parts/、render.log
set -uo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); D=$(cd "$1" && pwd); PORT=${2:-8813}; NP=${3:-$(nproc)}; FPS=${4:-60}
cd "$D"; exec 9>"$D/.render.lock"; flock -n 9 || { echo "!! 这个集目录正在渲染/合成（锁被占），不要并发跑"; exit 1; }
DUR=$(grep -oP '\bdur\s*:\s*\K[\d.]+' web/ep_config.js); [ -n "$DUR" ] || { echo "ep_config.js 里没有 dur"; exit 1; }
bash "$HERE/serve.sh" "$D" "$PORT" >/dev/null || exit 1
URL="http://127.0.0.1:$PORT/index.html"; mkdir -p parts
# 1) 先过自动检查（有 FAIL 就不渲）
PF=""; [ -f check_profile.json ] && PF="--profile $D/check_profile.json"
node "$HERE/check.js" "$URL" --quiet $PF || { echo "!! check.js 有 FAIL，先修再渲（确实要渲：FORCE=1）"; [ "${FORCE:-0}" = 1 ] || exit 1; }
# 2) 分段并行渲染：每段对齐到整帧
python3 - "$DUR" "$NP" "$FPS" > parts/plan.txt <<'PY'
import sys; d,n,f=float(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]); F=round(d*f)
cut=[round(F*i/n) for i in range(n+1)]
for i in range(n): print(i, cut[i]/f, cut[i+1]/f)
PY
pids=()
while read -r i a b; do
  if [ -n "${ONLY:-}" ] && ! [[ " $ONLY " == *" $i "* ]]; then continue; fi
  rm -f "parts/p$i.mp4"; node "$HERE/render.js" "$URL" "parts/p$i.mp4" "$a" "$b" "$FPS" > "parts/p$i.log" 2>&1 & pids+=($!)
done < parts/plan.txt
for p in "${pids[@]}"; do wait "$p"; done
# 3) 每段都必须 done（不 done 就不合成：之前出过“段没渲完就编码”的事故）
ok=1; while read -r i a b; do grep -q '^done' "parts/p$i.log" 2>/dev/null && [ -s "parts/p$i.mp4" ] || { echo "!! 第 $i 段失败：tail parts/p$i.log"; tail -3 "parts/p$i.log"; ok=0; }; done < parts/plan.txt
[ $ok = 1 ] || exit 1
: > parts/list.txt; while read -r i a b; do echo "file '$D/parts/p$i.mp4'" >> parts/list.txt; done < parts/plan.txt
# 4) 音效（sfx.py 或 ep_config.js 比 mix.wav 新就重算）
if [ "${NOSFX:-0}" != 1 ] && [ -f sfx.py ] && { [ ! -f mix.wav ] || [ sfx.py -nt mix.wav ] || [ web/ep_config.js -nt mix.wav ]; }; then python3 sfx.py || exit 1; fi
[ -f mix.wav ] || { echo "!! 没有 mix.wav（成片必须带 BGM+音效，没有“仅音效”交付）"; exit 1; }
# 5) 合成：-t 用 dur，不用 -shortest（会吃掉尾帧）
rm -f 成片.tmp.mp4
ffmpeg -y -nostdin -loglevel error -f concat -safe 0 -i parts/list.txt -i mix.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -c:a aac -b:a 320k -t "$DUR" -movflags +faststart 成片.tmp.mp4 || exit 1
NF=$(ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 成片.tmp.mp4); WANT=$(python3 -c "print(round($DUR*$FPS))")
AD=$(ffprobe -v error -select_streams a -show_entries stream=duration -of csv=p=0 成片.tmp.mp4)
echo "帧数 $NF / 应有 $WANT   音频 ${AD}s"
[ $(( NF > WANT ? NF - WANT : WANT - NF )) -le 1 ] || { echo "!! 帧数不对"; exit 1; }
mv 成片.tmp.mp4 成片.mp4
# 6) 联系表（每 0.5s 一格，带时间码）+ 运动/闪白检查 + 响度
rm -rf cs && mkdir cs && ffmpeg -nostdin -loglevel error -i 成片.mp4 -vf "fps=2,scale=480:-1,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf:text='%{pts\:hms}':x=8:y=8:fontsize=20:fontcolor=yellow:box=1:boxcolor=black@0.5,tile=4x4" cs/sheet_%d.jpg
python3 "$HERE/motion_check.py" 成片.mp4 || true
ffmpeg -nostdin -hide_banner -i 成片.mp4 -af ebur128 -f null - 2>&1 | grep -E '^\s+I:' | tail -1
md5sum 成片.mp4; echo ALLDONE
