// ===== kit.js：各集反复用到的小工具（从 EP1–EP29 里沉淀下来的稳定版本） =====
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const sm = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const LIN = x => x;
// 关键帧插值：keys = [[t, v, ease?], ...]，ease 作用在“到达这一帧”的那一段
function KF(keys, t, ease = E.io) { if (t <= keys[0][0]) return keys[0][1]; for (let i = 0; i < keys.length - 1; i++) { const [a, va] = keys[i], [b, vb] = keys[i + 1]; if (t < b) return lerp(va, vb, (keys[i + 1][2] || ease)((t - a) / (b - a))); } return keys[keys.length - 1][1]; }
// 对数空间插值（缩放、距离、尺度类的量都用它，推拉才自然）
const KFL = (keys, t, ease) => Math.exp(KF(keys.map(([a, v, e]) => [a, Math.log(v), e]), t, ease));
// 单调三次插值（镜头路径用，不会在每个关键帧停一下）
function smoothKF(keys, t) { const n = keys.length; if (t <= keys[0][0]) return keys[0][1]; if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0; while (keys[i + 1][0] < t) i++; const [x0, y0] = keys[i], [x1, y1] = keys[i + 1], h = x1 - x0;
  const sl = j => { if (j <= 0 || j >= n - 1) return 0; const d0 = (keys[j][1] - keys[j - 1][1]) / (keys[j][0] - keys[j - 1][0]), d1 = (keys[j + 1][1] - keys[j][1]) / (keys[j + 1][0] - keys[j][0]); return d0 * d1 <= 0 ? 0 : 2 / (1 / d0 + 1 / d1); };
  const m0 = sl(i), m1 = sl(i + 1), u = (t - x0) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * h * m1; }
// 重拍上的轻顶：kickAt(t, [重拍时间...], 幅度)，在 renderFrame 里做 scale
function kickAt(t, beats, a = .012, dur = .25) { let k = 1; for (const b of beats) { const d = t - b; if (d >= 0 && d < dur) k += a * (1 - d / dur) ** 2; } return k; }
function rr(g, x, y, w, h, r, c) { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
function pill(g, x, y, txt, a, o = {}) { if (a <= 0) return; g.save(); g.globalAlpha *= clamp(a); g.font = `900 ${o.size || 44}px ${SANSC}`; const w = g.measureText(txt).width + 50, h = (o.size || 44) + 30; rr(g, x - w / 2, y - h / 2, w, h, h / 2, o.bg || 'rgba(14,18,30,.86)'); g.fillStyle = o.fg || '#f2f0ea'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y + 2); g.restore(); keepOut(x - w / 2, y - h / 2, w, h, 'pill:' + txt, 'label'); }
// 中英双行标签胶囊（会自动登记成“标签框”，给 check.js 查重叠）
function tagPill(g, x, y, zh, en, a, o = {}) { if (a <= 0) return; const s = o.pop != null ? lerp(1.25, 1, E.back(clamp(o.pop))) : 1; g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = clamp(a);
  g.font = `900 ${o.size || 40}px ${SANSC}`; const w1 = g.measureText(zh).width; g.font = `italic ${o.ens || 24}px ${EN}`; const w2 = en ? g.measureText(en).width : 0; const w = Math.max(w1, w2) + 52, h = (o.size || 40) + (en ? 44 : 24);
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 20; rr(g, -w / 2, -h / 2, w, h, 18, o.bg || 'rgba(10,14,28,.84)'); g.shadowBlur = 0; if (o.ring) { g.strokeStyle = o.ring; g.lineWidth = 2.5; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 18); g.stroke(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${o.size || 40}px ${SANSC}`; g.fillStyle = o.fg || '#F4F0E8'; g.fillText(zh, 0, en ? -h / 2 + (o.size || 40) / 2 + 12 : 2);
  if (en) { g.font = `italic ${o.ens || 24}px ${EN}`; g.fillStyle = 'rgba(225,222,236,.82)'; g.fillText(en, 0, h / 2 - 19); } g.restore(); if (a > .5) keepOut(x - w / 2, y - h / 2, w, h, 'tag:' + zh, 'label'); }
// 左下角出处脚注（科学说法必须有）
function footnote2(g, zh, en, a) { if (a <= 0) return; g.save(); g.font = `700 22px ${SANSC}`; const w1 = g.measureText(zh).width; g.font = `italic 21px ${EN}`; const w2 = g.measureText(en).width; g.globalAlpha = a; rr(g, 36, 1008, Math.max(w1, w2) + 40, 62, 10, 'rgba(8,10,22,.72)'); g.restore();
  label(g, 56, 1025, zh, { size: 22, col: 'rgba(235,230,245,.8)', a }); g.save(); g.globalAlpha = a * .72; g.font = `italic 21px ${EN}`; g.fillStyle = '#EDE6F5'; g.textBaseline = 'middle'; g.fillText(en, 56, 1053); g.restore(); if (a > .5) keepOut(36, 1008, Math.max(w1, w2) + 40, 62, 'footnote', 'label'); }
// 白闪 / 暖闪：从光源处加法扩散，不要整屏铺一层纯色（会发灰）
function flashAt(g, t, t0, x = 960, y = 540, col = '255,246,225') { const p = t - t0; if (p <= -.07 || p >= .3) return; const a = p < 0 ? 1 - (-p) / .07 : p < .05 ? 1 : 1 - E.o((p - .05) / .25);
  g.save(); g.globalCompositeOperation = 'lighter'; const R = 300 + 1500 * E.o(clamp((p + .07) / .3)); const gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(.45, `rgba(${col},${.75 * a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore(); }
// drop 处的纯白闪：4 帧内褪完（0.067s 全白 + 0.1s 衰减）
function dropFlash(g, t, t0) { const p = t - t0; if (p < 0 || p >= .17) return; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(255,253,250,${p < .067 ? 1 : 1 - E.o((p - .067) / .1)})`; g.fillRect(0, 0, W, H); g.restore(); }
// 柔边光束（不要用矩形线性渐变，边缘像色块）
function softBeam(g, x, y, rx, ry, col, a) { if (a <= 0) return; g.save(); g.globalCompositeOperation = 'lighter'; g.translate(x, y); g.scale(1, ry / rx); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); }
// keepOut 的空实现（guard.js 加载后会替换成真正的登记函数）
if (typeof window.keepOut !== 'function') window.keepOut = function () {};
