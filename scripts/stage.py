#!/usr/bin/env python3
# 交付分块：python3 stage.py <成片.mp4> <输出目录(_传输)> [块大小MB=6]
# 为什么：outputs 挂载会改写 mp4 类文件、单文件有大小/超时限制 → 切成 .bin，每块加 16 字节零头（避免被识别成视频）
# 回到用户电脑后重组（device_bash）：
#   cd "<交付目录>" && : > 成片.mp4 && for p in _传输/h*.bin; do tail -c +17 "$p" >> 成片.mp4; done && md5sum 成片.mp4
import sys, os, hashlib
src, dst = sys.argv[1], sys.argv[2]; mb = int(sys.argv[3]) if len(sys.argv) > 3 else 6; os.makedirs(dst, exist_ok=True)
d = open(src, 'rb').read(); n = 0; step = mb * 1024 * 1024
for i in range(0, len(d), step): open(f'{dst}/h{n:02d}.bin', 'wb').write(b'\0' * 16 + d[i:i + step]); n += 1
md5 = hashlib.md5(d).hexdigest(); open(f'{dst}/md5.txt', 'w').write(f'{md5}  成片.mp4\n')
print(f'{n} 块  md5 {md5}  {len(d)} 字节   （每次 device_commit_files ≤5 块；传完在设备上重组并核对 md5）')
