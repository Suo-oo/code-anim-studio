// ---------- 基础 ----------
const W = 1920, H = 1080;
const cv = document.getElementById('c'); cv.width = W; cv.height = H;
const ctx = cv.getContext('2d');
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const E = {
  io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  o: t => 1 - Math.pow(1 - t, 3),
  o5: t => 1 - Math.pow(1 - t, 5),
  i: t => t * t * t,
  s: t => t * t * (3 - 2 * t),
  back: t => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  el: t => t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * (2 * Math.PI) / 3) + 1,
};
// 节拍：B(k) 第 k 拍，BAR(n) 第 n 小节（来自 ep_config.js）
const BEAT = (window.EP_CFG || {}).beat ?? .5;
const B = k => ((window.EP_CFG || {}).beat0 ?? 0) + BEAT * k;
const BAR = n => ((window.EP_CFG || {}).bar0 ?? 0) + ((window.EP_CFG || {}).barLen ?? BEAT * 4) * n;
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const TAU = Math.PI * 2;
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// ---------- 光晕贴图 ----------
const glowCache = {};
function glowSprite(col) {
  if (glowCache[col]) return glowCache[col];
  const c = mk(256, 256), g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, col); gr.addColorStop(.25, col.replace(/[\d.]+\)$/, m => (parseFloat(m) * .45) + ')'));
  gr.addColorStop(.6, col.replace(/[\d.]+\)$/, m => (parseFloat(m) * .1) + ')')); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); glowCache[col] = c; return c;
}
function glow(c, x, y, r, col, a = 1) {
  if (a <= 0.003 || r <= 0) return;
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = clamp(a);
  c.drawImage(glowSprite(col), x - r, y - r, r * 2, r * 2); c.restore();
}

// ---------- 胶片颗粒 & 暗角 ----------
const grainC = mk(512, 512); {
  const g = grainC.getContext('2d'), id = g.createImageData(512, 512), r = rng(7);
  for (let i = 0; i < id.data.length; i += 4) { const v = r() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 22; }
  g.putImageData(id, 0, 0);
}
function grain(t) {
  const f = Math.floor(t * 30), r = rng(f * 13 + 1);
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .55;
  const ox = -r() * 512, oy = -r() * 512;
  for (let x = ox; x < W; x += 512) for (let y = oy; y < H; y += 512) ctx.drawImage(grainC, x, y);
  ctx.restore();
}
function vignette(a = .55) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, H * 1.05);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

// ---------- 相机 ----------
// keys: [t, x, y, zoom, easing]
function camAt(keys, t) {
  if (t <= keys[0][0]) return { x: keys[0][1], y: keys[0][2], z: keys[0][3] };
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t <= b[0]) {
      const e = (b[4] || E.io)(seg(t, a[0], b[0]));
      // 缩放用对数插值，推拉更自然
      return { x: lerp(a[1], b[1], e), y: lerp(a[2], b[2], e), z: Math.exp(lerp(Math.log(a[3]), Math.log(b[3]), e)) };
    }
  }
  const l = keys[keys.length - 1]; return { x: l[1], y: l[2], z: l[3] };
}

// ---------- 3D 投影（盒子） ----------
function P3(cam) { // cam: {yaw,pitch,dist,f,cx,cy,ox,oy,oz}
  const cy_ = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  return (X, Y, Z) => {
    X -= cam.ox || 0; Y -= cam.oy || 0; Z -= cam.oz || 0;
    let x = X * cy_ - Z * sy, z = X * sy + Z * cy_;
    let y = Y * cp - z * sp; z = Y * sp + z * cp;
    const k = cam.f / (z + cam.dist);
    return [cam.cx + x * k, cam.cy + y * k, z + cam.dist];
  };
}
// 画一个盒子：x,y,z 是底面中心（y 向下为正，所以顶面在 y-h）
function box(c, pr, x, y, z, w, h, d, cols, alpha = 1) {
  const X0 = x - w / 2, X1 = x + w / 2, Y0 = y - h, Y1 = y, Z0 = z - d / 2, Z1 = z + d / 2;
  const v = [[X0, Y0, Z0], [X1, Y0, Z0], [X1, Y1, Z0], [X0, Y1, Z0], [X0, Y0, Z1], [X1, Y0, Z1], [X1, Y1, Z1], [X0, Y1, Z1]].map(p => pr(...p));
  const faces = [
    { i: [0, 1, 5, 4], c: cols.top },   // 顶
    { i: [3, 2, 1, 0], c: cols.front }, // 前 (z0)
    { i: [1, 2, 6, 5], c: cols.right },
    { i: [4, 7, 3, 0], c: cols.left || cols.right },
  ];
  c.save(); c.globalAlpha *= alpha;
  for (const f of faces) {
    const p = f.i.map(k => v[k]);
    // 背面剔除
    const ax = p[1][0] - p[0][0], ay = p[1][1] - p[0][1], bx = p[2][0] - p[0][0], by = p[2][1] - p[0][1];
    if (ax * by - ay * bx >= 0) continue;
    c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let k = 1; k < 4; k++) c.lineTo(p[k][0], p[k][1]); c.closePath();
    c.fillStyle = f.c; c.fill();
  }
  c.restore();
  return v;
}

// ---------- 字幕 ----------
const FONT = '"Noto Sans CJK SC","Noto Sans SC",sans-serif';
const ACC = '#FFC24A';
function parseRich(s) { // 【】里是强调色
  const out = []; let acc = false;
  for (const ch of s) { if (ch === '【') { acc = true; continue; } if (ch === '】') { acc = false; continue; } out.push({ ch, acc }); }
  return out;
}
// 普通字幕：逐字上浮
function caption(t, it) {
  const { t0, t1 } = it; if (t < t0 - .05 || t > t1 + .05) return;
  const size = it.size || 54, chars = parseRich(it.text);
  ctx.save(); ctx.font = `700 ${size}px ${FONT}`; ctx.textBaseline = 'middle';
  const ws = chars.map(c => ctx.measureText(c.ch).width + (it.sp || 2)); const tw = ws.reduce((a, b) => a + b, 0);
  let x = (it.x ?? W / 2) - (it.align === 'left' ? 0 : it.align === 'right' ? tw : tw / 2); const y = it.y ?? 150;
  const out = seg(t, t1 - .22, t1);
  // 背后一层柔和暗晕，保证可读
  const ina = seg(t, t0, t0 + .25);
  ctx.globalAlpha = .55 * ina * (1 - out);
  const bg = ctx.createRadialGradient(x + tw / 2, y, 0, x + tw / 2, y, tw * .62);
  bg.addColorStop(0, 'rgba(4,10,14,.55)'); bg.addColorStop(1, 'rgba(4,10,14,0)');
  ctx.fillStyle = bg; ctx.save(); ctx.translate(x + tw / 2, y); ctx.scale(1, (size * 2.2) / tw); ctx.translate(-(x + tw / 2), -y);
  ctx.fillRect(x - tw * .2, y - tw * .62, tw * 1.4, tw * 1.24); ctx.restore();
  for (let i = 0; i < chars.length; i++) {
    const d = it.stag ?? .028, p = E.o(seg(t, t0 + i * d, t0 + i * d + .32));
    if (p <= 0) { x += ws[i]; continue; }
    const a = p * (1 - out);
    ctx.globalAlpha = a;
    const yy = y + (1 - p) * 26 - out * 14;
    ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 3;
    if (chars[i].acc) {
      ctx.fillStyle = ACC; ctx.fillText(chars[i].ch, x, yy);
      ctx.shadowColor = 'rgba(255,170,40,.75)'; ctx.shadowBlur = 22 * p; ctx.shadowOffsetY = 0; ctx.fillText(chars[i].ch, x, yy);
    } else { ctx.fillStyle = it.col || '#F6F1E7'; ctx.fillText(chars[i].ch, x, yy); }
    x += ws[i];
  }
  ctx.restore();
}
// 大标题：逐字弹出 + 金色渐变 + 扫光
const bigC = mk(W, 400), bigG = bigC.getContext('2d');
function bigTitle(t, it) {
  const { t0, t1 } = it; if (t < t0 - .05 || t > t1 + .05) return;
  const size = it.size || 150, chars = parseRich(it.text);
  bigG.setTransform(1, 0, 0, 1, 0, 0); bigG.clearRect(0, 0, W, 400);
  bigG.font = `900 ${size}px ${FONT}`; bigG.textBaseline = 'middle';
  const ws = chars.map(c => bigG.measureText(c.ch).width + (it.sp ?? 6)); const tw = ws.reduce((a, b) => a + b, 0);
  let x = W / 2 - tw / 2; const cyy = 200;
  const out = seg(t, t1 - .25, t1);
  for (let i = 0; i < chars.length; i++) {
    const d = it.stag ?? .06, p = seg(t, t0 + i * d, t0 + i * d + .42);
    if (p <= 0) { x += ws[i]; continue; }
    const s = lerp(1.6, 1, E.back(p)), a = clamp(p * 3) * (1 - out);
    bigG.save(); bigG.globalAlpha = a; bigG.translate(x + ws[i] / 2, cyy + out * -10); bigG.scale(s, s);
    if (chars[i].acc || it.allGold) {
      const g = bigG.createLinearGradient(0, -size / 2, 0, size / 2); g.addColorStop(0, '#FFF0C2'); g.addColorStop(.5, '#FFC54D'); g.addColorStop(1, '#F08A1E');
      bigG.fillStyle = g;
    } else bigG.fillStyle = '#FBF6EC';
    bigG.fillText(chars[i].ch, -ws[i] / 2 + (it.sp ?? 6) / 2, 0); bigG.restore();
    x += ws[i];
  }
  // 扫光
  const sw = seg(t, t0 + .35, t0 + 1.1);
  if (sw > 0 && sw < 1) {
    bigG.save(); bigG.globalCompositeOperation = 'source-atop';
    const sx = lerp(W / 2 - tw / 2 - 200, W / 2 + tw / 2 + 200, E.io(sw));
    const g = bigG.createLinearGradient(sx - 120, 0, sx + 120, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    bigG.fillStyle = g; bigG.fillRect(0, 0, W, 400); bigG.restore();
  }
  const y = (it.y ?? 300) - 200;
  ctx.save();
  // 投影 + 光晕
  ctx.globalAlpha = .7; ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 10; ctx.drawImage(bigC, 0, y); ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35 * (1 - out); ctx.filter = 'blur(18px)'; ctx.drawImage(bigC, 0, y); ctx.restore();
  ctx.drawImage(bigC, 0, y);
}
// 冲击波环
function shock(c, x, y, p, r0, r1, col, w = 6) {
  if (p <= 0 || p >= 1) return;
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - p) * (1 - p);
  c.strokeStyle = col; c.lineWidth = w * (1 - p) + 1; c.beginPath(); c.arc(x, y, lerp(r0, r1, E.o(p)), 0, TAU); c.stroke(); c.restore();
}
