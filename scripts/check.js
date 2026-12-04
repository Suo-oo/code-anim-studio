// ===== check.js：渲染前的自动闸门（几十秒，替代“渲完才发现”的返工） =====
// node check.js <url> [--step 0.1] [--quiet] [--json out.json] [--profile 路径/profile.json]
// 查：页面报错 / mainReady / 帧耗时；字幕时长、字速、英文、金色词、首帧钩子、结尾；字压字、字压主体、出安全区、压水印；静止段；过曝/全黑帧
// 退出码：有 FAIL → 1
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const args = process.argv.slice(2); const url = args[0]; const opt = k => { const i = args.indexOf(k); return i > 0 ? args[i + 1] : null; };
const STEP = +(opt('--step') || .1), QUIET = args.includes('--quiet');
// 账号可调参数（profile.json 可覆盖）
let P = { capMin: 2.2, capHard: 2.0, cps: 7, cpsHard: 8.5, needEn: true, hookBy: 0, line2By: 1.3, enterBy: 3.5, staticSec: 2.0,
  safe: [40, 20, 1880, 1060], wm: [1640, 40, 1880, 96], capOverlapOk: .15,
  negGold: ['不', '没', '失', '痛', '累', '怕', '死', '哭', '难过', '苦', '伤', '病', '错', '输', '丢', '焦虑', '麻木', '孤独', '崩溃', '后悔', '遗憾', '绝望', '放弃'],
  negEnd: ['麻木', '孤独', '崩溃', '绝望', '失去', '再也', '放弃', '不会', '没有'] };
if (opt('--profile')) Object.assign(P, JSON.parse(fs.readFileSync(opt('--profile'), 'utf8')));
const out = { fail: [], warn: [], info: [] }; const F = (m) => out.fail.push(m), Wn = (m) => out.warn.push(m), I = (m) => out.info.push(m);
const fmt = t => (+t).toFixed(2);
const zhLen = s => [...s.replace(/[【】\s，。、！？：；“”‘’,.!?:;"'（）()—…·\-]/g, '')].length;
(async () => {
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|404|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  const t0 = Date.now(); await p.goto(url, { timeout: 180000 });
  try { await p.waitForFunction(() => window.mainReady, null, { timeout: 180000 }); } catch (e) { F('mainReady 一直没变 true（3 分钟）'); }
  if (errs.length) { errs.forEach(e => F('页面报错: ' + e)); return finish(b); }
  await p.evaluate(() => window.loadAll && window.loadAll()); I(`加载 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (!(await p.evaluate(() => !!window.__GUARD))) await p.addScriptTag({ path: path.join(__dirname, '../template/web/guard.js') });
  const meta = await p.evaluate(() => ({ dur: typeof DUR !== 'undefined' ? DUR : (window.EP_CFG || {}).dur, TXT: typeof TXT !== 'undefined' ? TXT : null, BIGS: typeof BIGS !== 'undefined' ? BIGS : null, cfg: window.EP_CFG || null }));
  const DUR = meta.dur; if (!DUR) { F('取不到 DUR'); return finish(b); }
  // ---------- 静态：字幕文稿 ----------
  const TXT = meta.TXT || [], BIGS = meta.BIGS || [];
  if (!meta.TXT) Wn('找不到 TXT（字幕数组），只做动态检查');
  for (const c of TXT) { const d = c.t1 - c.t0, n = zhLen(c.text), id = `字幕 ${fmt(c.t0)}s「${c.text}」`;
    if (d < P.capHard) F(`${id} 只有 ${d.toFixed(2)}s（< ${P.capHard}）`); else if (d < P.capMin) Wn(`${id} ${d.toFixed(2)}s（< ${P.capMin}）`);
    if (n / d > P.cpsHard) F(`${id} 字速 ${(n / d).toFixed(1)} 字/秒`); else if (n / d > P.cps) Wn(`${id} 字速 ${(n / d).toFixed(1)} 字/秒（> ${P.cps}）`);
    if (P.needEn && !c.en) F(`${id} 没有英文`); }
  for (const c of [...TXT, ...BIGS]) for (const m of (c.text.match(/【(.*?)】/g) || [])) if (P.negGold.some(w => m.includes(w))) Wn(`金色只给正向词：「${c.text}」里的 ${m}`);
  for (const c of BIGS) if (P.needEn && !c.en) F(`大字「${c.text}」没有英文`);
  const sortT = [...TXT].sort((a, b) => a.t0 - b.t0); for (let i = 1; i < sortT.length; i++) { const a = sortT[i - 1], c = sortT[i]; const o = a.t1 - c.t0; if (o > .01 && (a.y ?? 190) === (c.y ?? 190)) (o > P.capOverlapOk ? F : Wn)(`字幕时间重叠 ${o.toFixed(2)}s：「${a.text}」与「${c.text}」 @${fmt(c.t0)}`); }
  if (BIGS.length) { const hook = BIGS.filter(x => x.t0 <= P.hookBy); if (!hook.length) F('第 0 帧没有首句大字（钩子必须开场就满屏）');
    else { const l2 = BIGS.filter(x => x.t0 > P.hookBy && x.t0 <= P.line2By); if (!l2.length && hook.length < 2) Wn(`第二句没有在 ${P.line2By}s 内跟上`); if (!hook.some(x => (x.sw0 ?? 1) <= .1)) Wn('首句大字没有白色扫光（sw0≈.05）'); } }
  if (TXT.length && sortT[0].t0 > P.enterBy) Wn(`正文 ${fmt(sortT[0].t0)}s 才开始（应 ≤ ${P.enterBy}s）`);
  const ending = [...BIGS, ...TXT].filter(x => x.t1 >= DUR - .2).sort((a, b) => b.t0 - a.t0);
  if (ending.length) { const last = ending[0].text; if (/[？?]$/.test(last)) Wn(`结尾「${last}」是问句（不要评论钩子问句）`); if (P.negEnd.some(w => last.includes(w))) Wn(`结尾「${last}」含负面词，结尾要落在正向词`); }
  // ---------- 动态：逐帧采样版面 + 运动 ----------
  const ts = []; for (let t = 0; t < DUR - 1e-6; t += STEP) ts.push(+t.toFixed(3));
  const res = await p.evaluate(async ({ ts }) => {
    const sm = document.createElement('canvas'); sm.width = 96; sm.height = 54; const sg = sm.getContext('2d', { willReadFrequently: true }); const cv = document.getElementById('c'); const R = [];
    for (const t of ts) { const s = performance.now(); let err = null; try { renderFrame(t); } catch (e) { err = e.message; } const ms = performance.now() - s;
      sg.drawImage(cv, 0, 0, 96, 54); const d = sg.getImageData(0, 0, 96, 54).data; let lum = 0; const px = new Uint8Array(96 * 54); for (let i = 0, j = 0; i < d.length; i += 4, j++) { px[j] = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) | 0; lum += px[j]; }
      R.push({ t, ms, err, lum: lum / px.length, px: Array.from(px), texts: (window.__GUARD.texts || []).filter(x => x.a > .35), keep: window.__GUARD.keep || [] }); }
    return R; }, { ts });
  const pairs = new Map(); const add = (k, t, msg, fail) => { const e = pairs.get(k) || { a: t, b: t, msg, fail, n: 0 }; e.b = t; e.n++; pairs.set(k, e); };
  const ov = (A, B) => { const x = Math.max(0, Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x)), y = Math.max(0, Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y)); if (x < 10 || y < 10) return 0; /* 10px 以内的贴边不算：measureText 框比肉眼字形略大 */ return x * y / Math.min(A.w * A.h, B.w * B.h); };
  let maxMs = 0, sumMs = 0; const [sx0, sy0, sx1, sy1] = P.safe, WMB = { x: P.wm[0], y: P.wm[1], w: P.wm[2] - P.wm[0], h: P.wm[3] - P.wm[1] };
  for (const r of res) { if (r.err) { F(`renderFrame(${r.t}) 抛错: ${r.err}`); break; } maxMs = Math.max(maxMs, r.ms); sumMs += r.ms;
    for (const a of r.texts) { if (a.x < sx0 || a.x + a.w > sx1 || a.y < sy0 || a.y + a.h > sy1) add('safe' + a.text, r.t, `出安全区「${a.text}」`, true);
      if (ov(a, WMB) > .05) add('wm' + a.text, r.t, `压水印「${a.text}」`, false);
      for (const k of r.keep) if (ov(a, k) > .08) add(a.text + '|' + k.name, r.t, `字压${k.kind === 'label' ? '标签' : '主体'}「${a.text}」×「${k.name}」`, true); }
    for (let i = 0; i < r.texts.length; i++) for (let j = i + 1; j < r.texts.length; j++) { const A = r.texts[i], B = r.texts[j]; if (ov(A, B) > .04) { const iy = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y), ix = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x), hard = Math.min(ix, iy) >= 18; add(A.text + '|' + B.text, r.t, hard ? `字压字「${A.text}」×「${B.text}」` : `字贴得太近（<5px）「${A.text}」×「${B.text}」`, hard); } }
    const labels = r.keep.filter(k => k.kind === 'label'); for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) if (ov(labels[i], labels[j]) > .1) add(labels[i].name + '|' + labels[j].name, r.t, `标签互压「${labels[i].name}」×「${labels[j].name}」`, false); }
  for (const [, e] of pairs) { const span = e.b - e.a + STEP; if (e.n * STEP < .15) continue; (e.fail ? F : Wn)(`${e.msg}  ${fmt(e.a)}–${fmt(e.b + STEP)}s`); }
  // 首帧：大字真的在画面上
  if (res[0] && !res[0].texts.some(x => x.kind === 'big' && x.a > .8)) F('第 0 帧画面上没有完整的大字');
  // 静止段：相隔 0.1s 的采样平均像素差 < 0.9（≈成片口径 0.6）持续 > staticSec
  let st = null; for (let i = 1; i < res.length; i++) { let d = 0; const A = res[i].px, B = res[i - 1].px; for (let k = 0; k < A.length; k++) d += Math.abs(A[k] - B[k]); d /= A.length;
    if (d < .9) { /* 口径与 motion_check.py 的 0.6 对齐：画布采样含胶片颗粒，约多 0.3 */ if (st == null) st = res[i - 1].t; } else { if (st != null && res[i - 1].t - st > P.staticSec) Wn(`画面几乎不动 ${fmt(st)}–${fmt(res[i - 1].t)}s（${(res[i - 1].t - st).toFixed(1)}s）——加一点持续运动`); st = null; } }
  if (st != null && DUR - st > P.staticSec + 1.2) Wn(`结尾画面几乎不动 ${fmt(st)}s 起`);
  // 过曝 / 全黑（采样级；逐帧精查用 motion_check.py）
  let run = null; for (const r of res) { const bad = r.lum > 238 ? '过曝' : r.lum < 3 && r.t > .2 && r.t < DUR - 1.2 ? '全黑' : null; if (bad && !run) run = { k: bad, a: r.t, n: 0 }; if (bad && run) run.n++; if (!bad && run) { if (run.n * STEP > .12) F(`${run.k}画面 ${fmt(run.a)}s 起约 ${(run.n * STEP).toFixed(2)}s`); run = null; } }
  const msS = res.slice(1).map(r => r.ms).sort((a, b) => a - b), p95 = msS[Math.floor(msS.length * .95)] || 0;
  I(`采样 ${res.length} 帧，单帧耗时 平均 ${(sumMs / res.length).toFixed(0)}ms / P95 ${p95.toFixed(0)}ms` + (p95 > 400 ? '（偏慢：检查逐路径 filter blur / shadowBlur / 每帧重建缓存；整片渲染时间≈平均耗时×帧数÷并行数×2）' : ''));
  finish(b);
})().catch(e => { console.log('check.js 自身出错:', e.message); process.exit(2); });
async function finish(b) { await b.close();
  if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify(out, null, 1));
  for (const m of out.info) console.log('·', m); for (const m of out.warn) if (!QUIET || out.warn.length < 40) console.log('WARN', m); for (const m of out.fail) console.log('FAIL', m);
  console.log(`== ${out.fail.length} FAIL / ${out.warn.length} WARN`); process.exit(out.fail.length ? 1 : 0); }
