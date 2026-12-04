// ===== guard.js：版面登记，给 scripts/check.js 自动查“字压字 / 字压主体 / 出安全区 / 第 0 帧没首句” =====
// 用法：index.html 里放在所有脚本最后；check.js 发现页面没加载它时会自动注入（旧工程也能查）。
// 场景代码里对关键主体调用 keepOut(x, y, w, h, '名字')，表示“字不能压在这里”；标签胶囊用 kind='label'。
// 文字框用 measureText 的真实字形边界 + 描边半宽，不是粗估的行高。
(function () {
  const F = window.__GUARD = { texts: [], keep: [], t: 0 };
  window.keepOut = function (x, y, w, h, name = 'subject', kind = 'subject') { F.keep.push({ x, y, w, h, name, kind }); };
  const mctx = document.createElement('canvas').getContext('2d');
  const strip = s => String(s).replace(/[【】]/g, '');
  const S = typeof SANSC !== 'undefined' ? SANSC : 'sans-serif', ENF = typeof EN !== 'undefined' ? EN : 'serif', CY = typeof CAPY !== 'undefined' ? CAPY : 190;
  function box(txt, font, baseline) { mctx.font = font; mctx.textBaseline = baseline; const m = mctx.measureText(strip(txt)); return { w: m.width, up: m.actualBoundingBoxAscent, dn: m.actualBoundingBoxDescent }; }
  function wrap(name, fn) {
    if (typeof fn !== 'function') return fn;
    return function (t, it) {
      try {
        const { t0, t1 } = it; if (t >= t0 && t <= t1) {
          const isBig = name === 'big', size = it.size || (isBig ? 170 : 72), sp = it.sp ?? (isBig ? 8 : 4), st = size * (isBig ? .055 : .045);
          const n = [...strip(it.text)].length, m = box(it.text, `${isBig ? 900 : 700} ${size}px ${S}`, 'middle'), tw = m.w + sp * n;
          const cx = it.x ?? 960, cy = isBig ? (it.y ?? 300) : (it.y ?? CY);
          const x = it.align === 'left' ? cx : it.align === 'right' ? cx - tw : cx - tw / 2;
          const inA = isBig ? clamp((t - t0) / .45) : clamp((t - t0) / .15), outA = 1 - clamp((t - (t1 - (isBig ? .3 : .12))) / (isBig ? .3 : .12));
          const a = Math.min(inA, outA);
          F.texts.push({ kind: name, text: it.text, x: x - st, y: cy - m.up - st, w: tw + 2 * st, h: m.up + m.dn + 2 * st, a, t0, t1 });
          if (it.en) { // big 的英文是 alphabetic 基线（y + size*.88），cap 的英文是 middle 基线（y + size*.5 + 38）
            const es = isBig ? 50 : 40, ey = isBig ? cy + size * .88 : cy + size * .5 + 38, e = box(it.en, `italic ${es}px ${ENF}`, isBig ? 'alphabetic' : 'middle'), est = isBig ? 3.5 : 3;
            F.texts.push({ kind: name + '-en', text: it.en, x: cx - e.w / 2 - est, y: ey - e.up - est, w: e.w + 2 * est, h: e.up + e.dn + 2 * est, a, t0, t1 }); }
        }
      } catch (e) { }
      return fn.apply(this, arguments);
    };
  }
  if (typeof cap === 'function') cap = wrap('cap', cap);
  if (typeof big === 'function') big = wrap('big', big);
  const rf = window.renderFrame;
  if (typeof rf === 'function') window.renderFrame = function (t) { F.texts = []; F.keep = []; F.t = t; return rf.apply(this, arguments); };
})();
