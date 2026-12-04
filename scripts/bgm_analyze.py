#!/usr/bin/env python3
# BGM 实测：python3 bgm_analyze.py bgm.wav [--dur 55] [--phase N] [--no-click]
# 输出：拍长（可靠，误差 <1ms）、四个“强拍相位”候选及证据、段落边界（能量+和声变化最大的点）、每小节能量条、
#       安静段 / drop 候选、建议时长，以及 grid_check.wav（BGM + 节拍器：小节第一拍高音、其余低音）用来“听一遍确认”。
# 经验（8 首实测对照）：拍长自动测得很准；但“哪一拍是小节第一拍”自动判断只有约一半对——
#   所以：已知歌用 references/bgm.md 里的卡片；新歌用本脚本出候选 + 听 grid_check.wav 确认，确认后用 --phase 固定。
#   大动作（drop 白闪、换场）卡在“段落边界”表里实测的时间点上，而不是靠数小节推。
import sys, os, numpy as np, librosa, soundfile as sf
a = sys.argv; path = a[1]
opt = lambda k, d=None: (a[a.index(k) + 1] if k in a else d)
TARGET = float(opt('--dur', 55)); FIX = opt('--phase'); BPB = 4
y, sr = librosa.load(path, sr=22050, mono=True); D = len(y) / sr; hop = 256
nz = np.where(np.abs(y) > .01)[0]; first = nz[0] / sr if len(nz) else 0
oenv = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
tempo, beats = librosa.beat.beat_track(onset_envelope=oenv, sr=sr, hop_length=hop, units='time', tightness=200)
bt = np.asarray(beats); k = np.arange(len(bt)).astype(float); A = np.vstack([np.ones_like(k), k]).T
for _ in range(3):
    c, *_ = np.linalg.lstsq(A, bt, rcond=None); res = bt - A @ c; keep = np.abs(res) < max(.03, 2.5 * res.std()); A, bt = A[keep], bt[keep]
beat0, beat = float(c[0]), float(c[1]); beat0 -= np.floor(beat0 / beat) * beat
grid = beat0 + beat * np.arange(int((D - beat0) / beat)); fr = librosa.time_to_frames(grid, sr=sr, hop_length=hop)
# 段落边界：前后 8 拍的能量（对数 RMS）差 + 和声（chroma）差
rms = librosa.feature.rms(y=y, hop_length=hop)[0]; Lb = np.log(librosa.util.sync(rms[None], fr, aggregate=np.mean, pad=False)[0] + 1e-6)
C = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=hop); Cs = librosa.util.sync(C, fr, aggregate=np.mean, pad=False)
n = len(Lb); sc = np.zeros(n); Wd = 8
for i in range(Wd, n - Wd):
    p, q = Cs[:, i:i + Wd].mean(1), Cs[:, i - Wd:i].mean(1)
    sc[i] = abs(Lb[i:i + Wd].mean() - Lb[i - Wd:i].mean()) + 5 * (1 - p @ q / (np.linalg.norm(p) * np.linalg.norm(q) + 1e-9))
pk = [i for i in range(1, n - 1) if sc[i] >= sc[i - 1] and sc[i] >= sc[i + 1] and sc[i] > 0]; pk = sorted(pk, key=lambda i: -sc[i])[:10]
votes = np.zeros(BPB)
for i in pk: votes[i % BPB] += sc[i]
phase = int(FIX) if FIX is not None else int(np.argmax(votes))
bar0 = beat0 + phase * beat; barLen = beat * BPB
print(f'时长 {D:.2f}s  声音从 {first:.2f}s 开始  BPM {60 / beat:.2f}')
print(f'拍网格   B(k)  = {beat0:.4f} + {beat:.5f}·k      ← 可靠')
print('强拍相位候选（段落边界落在哪个相位上的得分）：')
for p in range(BPB): print(f'   相位 {p}: bar0 = {beat0 + p * beat:.4f}   得分 {votes[p]:.2f}' + ('   ← 采用' if p == phase else ''))
print(f'小节网格 Bm(m) = {bar0:.4f} + {barLen:.5f}·m' + ('' if FIX is not None else '      ← 需要听 grid_check.wav 确认（不对就 --phase 换）'))
print('\n段落边界（变化最大的 10 个点，大动作卡这些时间）：')
for i in sorted(pk): print(f'   {grid[i]:6.2f}s   第 {i} 拍（小节内第 {(i - phase) % BPB + 1} 拍）  强度 {sc[i]:.2f}')
# 每小节能量
nbar = int((D - bar0) / barLen); tr = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=hop)
E = np.array([rms[(tr >= bar0 + m * barLen) & (tr < bar0 + (m + 1) * barLen)].mean() for m in range(nbar)]); En = E / (np.median(E) + 1e-9)
print('\n小节  时间     能量')
for m in range(nbar): print(f'{m:3d}  {bar0 + m * barLen:6.2f}s  {"█" * int(min(40, En[m] * 20)):<40} {En[m]:.2f}')
quiet = []; m = 0
while m < nbar:
    if En[m] < .7:
        j = m
        while j < nbar and En[j] < .7: j += 1
        if j - m >= 2: quiet.append((m, j))
        m = j
    else: m += 1
print('\n安静段（<0.7×中位数，≥2 小节）：' + ('；'.join(f'第 {p}–{q} 小节 {bar0 + p * barLen:.2f}–{bar0 + q * barLen:.2f}s' for p, q in quiet) or '无'))
ends = [bar0 + m * barLen for m in range(nbar + 1) if abs(bar0 + m * barLen - TARGET) < barLen * 3]
print('建议成片时长（落在小节线上）：' + '、'.join(f'{e:.2f}s' for e in ends))
print('\n粘到 web/ep_config.js：')
print(f'  bar0: {bar0:.4f}, barLen: {barLen:.5f}, beat0: {beat0:.4f}, beat: {beat:.5f},')
if quiet: print(f'  quiet: [{bar0 + quiet[-1][0] * barLen:.2f}, {bar0 + quiet[-1][1] * barLen:.2f}],')
if pk: print(f'  drop: {grid[pk[0]]:.2f},   // 最强段落边界；以听感为准')
if '--no-click' not in a:
    y2, sr2 = librosa.load(path, sr=44100, mono=True); t = np.arange(int(.05 * sr2)) / sr2
    hi = np.sin(2 * np.pi * 1760 * t) * np.exp(-t * 60); lo = np.sin(2 * np.pi * 880 * t) * np.exp(-t * 80) * .6; out = y2 * .6
    for i, tb in enumerate(beat0 + beat * np.arange(int((D - beat0) / beat))):
        s = int(tb * sr2); clk = hi if (i - phase) % BPB == 0 else lo; e = min(len(out), s + len(clk)); out[s:e] += clk[:e - s] * .5
    op = os.path.join(os.path.dirname(os.path.abspath(path)), 'grid_check.wav'); sf.write(op, np.clip(out, -1, 1), sr2); print(f'\n已写 {op}：高音“嘀”应该落在每小节第一拍、段落开始处')
