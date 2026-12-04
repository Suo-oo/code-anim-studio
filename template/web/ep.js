// ===== 本集：{{TITLE}} =====
// 结构约定（不要改顺序）：时间点 T → 场景函数 → 字幕 TXT / 大字 BIGS → loadAll / renderFrame / renderCover → mainReady
// 不要重新声明 lib.js / base.js / kit.js 里已有的名字（KF、ramp、rr、pill……），会直接 SyntaxError 整页白屏。
let COVER = false;
const CFG_ = window.EP_CFG;

// ---------- 时间点：全部从小节网格推出来，不写死秒数 ----------
const T = {
  hook: 0,              // 第 0 帧：首句大字已经在画面上
  enter: Bm(1.7),       // ≤3 秒进入正文
  mid: Bm(8),
  drop: CFG_.drop,      // drop：白闪 + 新运动 + 大字
  end: DUR,
};

// ---------- 场景（示例：可直接删掉换成本集内容） ----------
const SC = mk(W, H), sg = SC.getContext('2d');
function scene(g, t) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none';
  const bgG = g.createLinearGradient(0, 0, 0, H); bgG.addColorStop(0, '#0b1024'); bgG.addColorStop(1, '#1c1430'); g.fillStyle = bgG; g.fillRect(0, 0, W, H);
  // 主体：一颗呼吸的光球（关键主体 → keepOut 登记，字幕不许压它）
  const r = 120 + 18 * Math.sin(t * 1.3) + (t > T.drop ? 80 * E.o(clamp((t - T.drop) / .8)) : 0), x = 960 + 320 * Math.sin(t * .45), y = 700 + 40 * Math.sin(t * .9);
  glow(g, x, y, r * 4, 'rgba(255,200,140,1)', .55); g.fillStyle = '#FFE9C8'; g.beginPath(); g.arc(x, y, r * .55, 0, TAU); g.fill();
  keepOut(x - r * .6, y - r * .6, r * 1.2, r * 1.2, '光球');
  // 一直有东西在动：漂浮粒子（避免 >1.5 秒的静止段）
  for (let i = 0; i < 160; i++) { const q = rng(i * 13 + 5), sz = 2 + 5 * q() ** 3, px = (q() * W + t * (40 + q() * 90)) % W, py = H - ((q() * H + t * (60 + q() * 120)) % H); g.fillStyle = `rgba(255,236,210,${.2 + .5 * q()})`; g.beginPath(); g.arc(px, py, sz, 0, TAU); g.fill(); }
}

// ---------- 字幕：≥2.2 秒；≤7 字/秒；每条都有英文；金色【】只给正向词 ----------
const TXT = [
  { t0: T.enter, t1: Bm(4) - .04, text: '第一句正文字幕', en: 'First line of narration' },
  { t0: Bm(4), t1: Bm(6.3) - .04, text: '第二句，先出读数再出字幕', en: 'Readouts first, captions second' },
];
// ---------- 大字：第 0 帧就满屏首句（sw0 白色扫光），第二句 ~0.95s 跟上 ----------
const BIGS = [
  { t0: -1.5, sw0: .05, t1: T.enter + .08, text: '第一行大字钩子', size: 136, y: 145, en: 'The hook, line one', stag: .02 },
  { t0: .95, t1: T.enter + .08, text: '第二行落在【正向词】', size: 136, y: 345, en: 'Line two lands on a positive word', stag: .04 },
  { t0: T.drop + .03, t1: DUR + 1, text: '结尾大字', size: 140, y: 145, en: 'The closing line', stag: 0, sharp: true },
];

// ---------- 合成 ----------
window.loadAll = async () => { for (const f of [`900 100px ${SANSC}`, `700 50px ${SANSC}`, `italic 40px ${EN}`, 'italic 600 40px SuoulWM']) await document.fonts.load(f); };
window.renderFrame = (t) => {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  scene(sg, t);
  const quiet = t >= (CFG_.quiet || [0, 0])[0] && t < (CFG_.quiet || [0, 0])[1];
  const k = quiet ? 1 : kickAt(t, Array.from({ length: 40 }, (_, n) => Bm(n)), .01);
  ctx.save(); ctx.translate(960, 600); ctx.scale(k, k); ctx.translate(-960, -600); ctx.drawImage(SC, 0, 0); ctx.restore();
  dropFlash(ctx, t, T.drop);
  // 顶部压暗：大字/字幕区永远有底
  const bigOn = BIGS.some(b => t >= b.t0 && t < b.t1); const tg = ctx.createLinearGradient(0, 0, 0, bigOn ? 580 : 400); tg.addColorStop(0, `rgba(0,0,0,${bigOn ? .62 : .58})`); tg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = tg; ctx.fillRect(0, 0, W, 580);
  if (!COVER) { for (const it of TXT) cap(t, it); for (const it of BIGS) big(t, it); }
  vignette(.38); grain(t);
  const fo = seg(t, DUR - 1.1, DUR); if (fo > 0) { ctx.fillStyle = `rgba(0,0,0,${fo})`; ctx.fillRect(0, 0, W, H); }
  watermark();
};
// 封面：4:3 与 3:4 两张，字直接画在封面上（不靠视频帧里的字）
window.renderCover = (kk) => {
  const v = kk === '3x4', cw = v ? 1080 : 1440, ch = v ? 1440 : 1080, out = mk(cw, ch), g = out.getContext('2d');
  COVER = true; renderFrame(T.drop + 1.2); COVER = false;
  if (v) g.drawImage(cv, 960 - 405, 0, 810, 1080, 0, 0, cw, ch); else g.drawImage(cv, 240, 0, 1440, 1080, 0, 0, cw, ch);
  const gr = g.createLinearGradient(0, 0, 0, ch * .55); gr.addColorStop(0, 'rgba(4,4,10,.96)'); gr.addColorStop(1, 'rgba(4,4,10,0)'); g.fillStyle = gr; g.fillRect(0, 0, cw, ch * .55);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${v ? 96 : 104}px ${SANSC}`; g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 30; g.fillStyle = '#FBF7EE'; g.fillText('封面第一行', cw / 2, v ? 230 : 120);
  const gg = g.createLinearGradient(0, 0, 0, ch * .4); gg.addColorStop(0, '#FFF3CF'); gg.addColorStop(1, '#D0801E'); g.fillStyle = gg; g.font = `900 ${v ? 116 : 124}px ${SANSC}`; g.fillText('封面第二行', cw / 2, v ? 400 : 260);
  return out.toDataURL('image/png'); };
window.mainReady = true; // 有贴图/预渲染要等的话：loadTex().then(() => { window.mainReady = true; })
