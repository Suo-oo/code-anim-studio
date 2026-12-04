// ===== 字幕 v2：参考三个爆款（粗黑体、上方、约 72px；大字 160–200px） =====
// 片长和节拍网格来自 ep_config.js（每集自己的 BGM 用 scripts/bgm_analyze.py 实测后填写）
const CFG = window.EP_CFG || {};
const DUR = CFG.dur ?? 55.2;
const Bm = m => (CFG.bar0 ?? 0) + (CFG.barLen ?? 2) * m; // 第 m 小节的强拍（小节第一拍）
const BT = (CFG.barLen ?? 2) / 4;
const SANSC = '"Noto Sans CJK SC","Noto Sans SC",sans-serif', SERIF = '"Noto Serif CJK SC",serif', EN = '"Liberation Serif","DejaVu Serif",serif', GOLD = '#F6C150';
const CAPY = 190;
// 普通字幕：粗黑体 72px，逐字弹起；【】里金色
function cap(t, it) {
  const { t0, t1 } = it; if (t < t0 - .05 || t > t1 + .05) return;
  const size = it.size || 72, chars = parseRich(it.text), sp = it.sp ?? 4;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.font = `700 ${size}px ${SANSC}`; ctx.textBaseline = 'middle';
  const ws = chars.map(c => ctx.measureText(c.ch).width + sp); const tw = ws.reduce((a, b) => a + b, 0);
  const cx = it.x ?? W / 2, y = it.y ?? CAPY; let x = it.align === 'left' ? cx : it.align === 'right' ? cx - tw : cx - tw / 2;
  const out = seg(t, t1 - .12, t1), ina = seg(t, t0, t0 + .15), A = ina * (1 - out);
  // 字后暗晕
  ctx.save(); ctx.globalAlpha = .55 * A; ctx.translate(x + tw / 2, y + 4); ctx.scale(1, (size * 1.9) / (tw * 1.25)); const bg = ctx.createRadialGradient(0, 0, 0, 0, 0, tw * .62); bg.addColorStop(0, 'rgba(0,0,0,.75)'); bg.addColorStop(.6, 'rgba(0,0,0,.35)'); bg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = bg; ctx.fillRect(-tw, -tw, tw * 2, tw * 2); ctx.restore();
  for (let i = 0; i < chars.length; i++) { const d = it.stag ?? .016, p = seg(t, t0 + i * d, t0 + i * d + .2); if (p <= 0) { x += ws[i]; continue; }
    const e = E.o(p), s = lerp(1.18, 1, E.back(p)); ctx.save(); ctx.globalAlpha = clamp(p * 2.2) * (1 - out); ctx.translate(x + ws[i] / 2, y + (1 - e) * 22 - out * 10); ctx.scale(s, s);
    const bl = (1 - p) * 4; ctx.filter = bl > .6 ? `blur(${bl.toFixed(1)}px)` : 'none';
    ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 3;
    if (chars[i].acc) { ctx.fillStyle = it.accCol || GOLD; ctx.fillText(chars[i].ch, -ws[i] / 2 + sp / 2, 0); ctx.shadowColor = 'rgba(255,170,50,.8)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 0; ctx.fillText(chars[i].ch, -ws[i] / 2 + sp / 2, 0); }
    else { ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(20,12,6,.75)'; ctx.lineWidth = size * .09; ctx.strokeText(chars[i].ch, -ws[i] / 2 + sp / 2, 0); ctx.fillStyle = '#FBF7EE'; ctx.fillText(chars[i].ch, -ws[i] / 2 + sp / 2, 0); }
    ctx.restore(); x += ws[i]; }
  if (it.en) { ctx.filter = 'none'; ctx.globalAlpha = seg(t, t0 + .25, t0 + .7) * (1 - out) * .72; ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 8; ctx.globalAlpha = seg(t, t0 + .05, t0 + .3) * (1 - out) * .96; ctx.font = `italic 40px ${EN}`; ctx.textAlign = "center"; ctx.fillStyle = "#FFF6E8"; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(20,12,6,.8)'; ctx.lineWidth = 6; ctx.strokeText(it.en, x - tw / 2, y + size * .5 + 38); ctx.fillText(it.en, x - tw / 2, y + size * .5 + 38); }
  ctx.restore();
}

function big(t, it) {
  const { t0, t1 } = it; if (t < t0 - .05 || t > t1 + .05) return;
  const size = it.size || 170, chars = parseRich(it.text);
  bigG.setTransform(1, 0, 0, 1, 0, 0); bigG.clearRect(0, 0, W, 400); bigG.font = `900 ${size}px ${SANSC}`; bigG.textBaseline = 'middle';
  const sp = it.sp ?? 8; const ws = chars.map(c => bigG.measureText(c.ch).width + sp); const tw = ws.reduce((a, b) => a + b, 0);
  let x = (it.x ?? W / 2) - tw / 2; const out = seg(t, t1 - .3, t1);
  for (let i = 0; i < chars.length; i++) { const p = seg(t, t0 + i * (it.stag ?? .06), t0 + i * (it.stag ?? .06) + .45); if (p <= 0) { x += ws[i]; continue; }
    const s = lerp(1.5, 1, E.back(p)), a = clamp(p * 2.5) * (1 - out); bigG.save(); bigG.globalAlpha = a; bigG.translate(x + ws[i] / 2, 200); bigG.scale(s, s); bigG.filter = (p < .45 && !it.sharp) ? `blur(${((1 - p / .45) * 16).toFixed(1)}px)` : 'none';
    const gg = bigG.createLinearGradient(0, -size / 2, 0, size / 2); gg.addColorStop(0, '#FFF3CF'); gg.addColorStop(.45, '#F8C860'); gg.addColorStop(1, '#D0801E');
    bigG.lineJoin = 'round'; bigG.strokeStyle = 'rgba(28,16,8,.92)'; bigG.lineWidth = size * .11; bigG.strokeText(chars[i].ch, -ws[i] / 2 + sp / 2, 0); bigG.fillStyle = (chars[i].acc || it.allGold) ? gg : '#FBF7EE'; bigG.fillText(chars[i].ch, -ws[i] / 2 + sp / 2, 0); bigG.restore(); x += ws[i]; }
  const sw0 = it.sw0 ?? t0 + .45, sw = seg(t, sw0, sw0 + .8); if (sw > 0 && sw < 1) { bigG.save(); bigG.globalCompositeOperation = 'source-atop'; const cx = it.x ?? W / 2, sx = lerp(cx - tw / 2 - 200, cx + tw / 2 + 200, E.io(sw)); const gg = bigG.createLinearGradient(sx - 120, 0, sx + 120, 0); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(.5, 'rgba(255,255,255,.5)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); bigG.fillStyle = gg; bigG.fillRect(0, 0, W, 400); bigG.restore(); }
  const y = (it.y ?? 300) - 200;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = .8 * (1 - out); ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 44; ctx.shadowOffsetY = 10; ctx.drawImage(bigC, 0, y); ctx.restore();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .0; ctx.filter = 'blur(24px)'; ctx.drawImage(bigC, 0, y); ctx.restore();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bigC, 0, y);
  if (it.en) { ctx.globalAlpha = seg(t, t0 + .5, t0 + 1) * (1 - out) * .78; ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 10; ctx.globalAlpha = seg(t, t0 + .15, t0 + .45) * (1 - out) * .95; ctx.font = `italic 50px ${EN}`; ctx.textAlign = "center"; ctx.fillStyle = "#FFF4DE"; ctx.shadowBlur = 14; ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(28,16,8,.85)"; ctx.lineWidth = 7; ctx.strokeText(it.en, it.x ?? W / 2, (it.y ?? 300) + size * .88); ctx.fillText(it.en, it.x ?? W / 2, (it.y ?? 300) + size * .88); }
  ctx.restore();
}
function tag(t, t0, t1, l1, l2) { const a = seg(t, t0, t0 + .4) * (1 - seg(t, t1 - .3, t1)); if (a <= 0) return; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.textAlign = 'right'; ctx.font = `italic 46px ${EN}`; ctx.fillStyle = '#EAD9B8'; ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 12; ctx.fillText(l1, W - 70, 100); ctx.font = `700 26px ${SANSC}`; ctx.fillStyle = 'rgba(234,217,184,.85)'; ctx.fillText(l2, W - 70, 142); ctx.fillStyle = 'rgba(234,217,184,.5)'; ctx.fillRect(W - 250, 160, 180, 1.5); ctx.restore(); }
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v); }
function fbm(x, y, o = 5) { let a = 0, f = 1, s = .5; for (let i = 0; i < o; i++) { a += vnoise(x * f, y * f) * s; f *= 2.03; s *= .5; } return a; }
// 颜色解析：支持 #rrggbb 和 rgb()/rgba()（旧版只认 hex，传 rgb() 会得到 NaN，乘风 EP01 踩过）
function hx(c) { if (c[0] === '#') return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; const m = c.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2]]; }
function mixC(a, b, u) { const A = hx(a), B_ = hx(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B_[i], clamp(u)))).join(',')})`; }
function mixA(a, b, u, al) { const A = hx(a), B_ = hx(b); return `rgba(${A.map((v, i) => Math.round(lerp(v, B_[i], clamp(u)))).join(',')},${al})`; }
function label(g, x, y, txt, o = {}) { g.save(); g.font = `${o.w || 700} ${o.size || 30}px ${SANSC}`; g.textAlign = o.align || 'left'; g.textBaseline = 'middle'; g.globalAlpha *= o.a ?? 1; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 10; if ((o.size || 30) >= 40) { g.lineJoin = 'round'; g.strokeStyle = 'rgba(12,10,20,.85)'; g.lineWidth = (o.size || 30) * .16; g.strokeText(txt, x, y); } g.fillStyle = o.col || '#F4EEE2'; g.fillText(txt, x, y); g.restore(); }
function callout(g, ax, ay, bx, by, txt, a, col = GOLD) { if (a <= 0) return; const p = E.o(clamp(a * 1.6)); g.save(); g.globalAlpha = clamp(a * 2); g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(ax, ay); g.lineTo(lerp(ax, bx, p), lerp(ay, by, p)); g.stroke(); g.fillStyle = col; g.beginPath(); g.arc(ax, ay, 5, 0, TAU); g.fill(); g.restore(); label(g, bx + (bx > ax ? 14 : -14), by, txt, { a: clamp(a * 2 - .5), col, align: bx > ax ? 'left' : 'right', size: 46, w: 900 }); }
function flash(t, t0, d, a, col = '255,255,255') { const p = seg(t, t0, t0 + d); if (p <= 0 || p >= 1) return; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(${col},${a * (1 - E.o(p))})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
