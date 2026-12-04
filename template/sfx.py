# ===== 本集音效：时间网格直接读 web/ep_config.js（和画面同一份） =====
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sfxlib import *
C = cfg_from_js('web/ep_config.js'); BT = BARLEN / 4
T = dict(enter=Bm(1.7), drop=C['drop'])   # 和 ep.js 的 T 保持同名同值
# 开场钩子：大字出现 / 第二行
whoosh(0.0, .6, 2400, 700, .03); chime(.95, 1174.7, .03)
# drop
riser(T['drop'] - 2.0, T['drop'], g=.05); drop_hit(T['drop'])
mix_out('bgm.wav', 'mix.wav')
