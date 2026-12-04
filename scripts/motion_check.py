#!/usr/bin/env python3
# 成片逐帧检查：python3 motion_check.py 成片.mp4 [--static 1.5]
# 查：静止段（>1.5s 画面几乎不动）、纯色帧（白闪/灰闪/黑场超过 4 帧）、硬切/跳变（列出来人工确认是不是故意的）
import sys, subprocess, numpy as np
path = sys.argv[1]; STATIC = float(sys.argv[sys.argv.index("--static") + 1]) if "--static" in sys.argv else 2.0
w, h = 96, 54
fps = eval(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout.strip())
raw = subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-i', path, '-vf', f'scale={w}:{h}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(np.float32); n = len(fr); dur = n / fps
mean = fr.mean((1, 2)); std = fr.std((1, 2)); diff = np.r_[0, np.abs(np.diff(fr, axis=0)).mean((1, 2))]
fails, warns, infos = [], [], []
def runs(mask):
    out = []; i = 0
    while i < n:
        if mask[i]:
            j = i
            while j < n and mask[j]: j += 1
            out.append((i, j)); i = j
        else: i += 1
    return out
# 纯色帧（白/灰/黑）：开头 0.2s 和结尾 1.2s 的淡出除外
for a, b in runs(std < 7):
    if a / fps < .2 or b / fps > dur - 1.2: continue
    kind = '白' if mean[a:b].mean() > 220 else '黑' if mean[a:b].mean() < 12 else '灰'
    # 白闪 ≤4 帧；灰场一律是 bug（叠化把画面洗灰）；中途纯黑帧观众会以为视频结束了（转场压暗 ≤72%，不出纯黑）
    if kind == '灰' and b - a > 2: fails.append(f'灰场 {a / fps:.2f}s 共 {b - a} 帧（叠化/转场把画面洗成了灰色）')
    elif kind == '黑' and b - a > 2: fails.append(f'黑场 {a / fps:.2f}s 共 {b - a} 帧（中途不能出纯黑，转场压暗 ≤72%）')
    elif kind == '白' and b - a > 4: fails.append(f'白场 {a / fps:.2f}s 共 {b - a} 帧（白闪要 4 帧内褪完）')
    else: infos.append(f'{kind}场 {a / fps:.2f}s 共 {b - a} 帧')
# 过曝：整体很亮且持续
for a, b in runs(mean > 225):
    if b - a > 6: warns.append(f'过曝 {a / fps:.2f}–{b / fps:.2f}s（均值 {mean[a:b].mean():.0f}）')
# 静止段
# 和 check.js 同一个口径：相隔 0.1s 的两帧（96×54 灰度）平均差 < 0.6 视为“几乎不动”
lag = max(1, round(fps * .1)); d10 = np.r_[np.full(lag, 99.0), np.abs(fr[lag:] - fr[:-lag]).mean((1, 2))]
for a, b in runs(d10 < .6):
    if (b - a) / fps > STATIC and b / fps < dur - 1.0: warns.append(f'几乎静止 {a / fps:.2f}–{b / fps:.2f}s（{(b - a) / fps:.1f}s）')
# 跳变：单帧差异远大于周围（硬切、物体突然出现/消失、相机跳）
med = np.median(diff[1:]) + 1e-3
for i in np.where((diff > 28) & (diff > 8 * med))[0]: infos.append(f'跳变 {i / fps:.2f}s（帧差 {diff[i]:.0f}）——确认是故意的硬切/白闪')
print(f'帧数 {n}  {fps:.0f}fps  {dur:.2f}s  平均帧差 {diff[1:].mean():.2f}')
for m in infos[:30]: print('·', m)
for m in warns: print('WARN', m)
for m in fails: print('FAIL', m)
print(f'== {len(fails)} FAIL / {len(warns)} WARN'); sys.exit(1 if fails else 0)
