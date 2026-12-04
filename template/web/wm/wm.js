// ===== 水印（右上角，颜色跟背景自适应）。文字来自 EP_CFG.wm（账号档案里定），renderFrame 最后调用 watermark() =====
(function(){ const st=document.createElement('style'); st.textContent="@font-face{font-family:SuoulWM;src:url(wm/cormorant-garamond-latin-600-italic.woff2);font-style:italic;font-weight:600}"; document.head.appendChild(st); })();
let WM_SIZE = 0, WM_EMA = null;
function watermark() {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!WM_SIZE) { ctx.font = 'italic 600 60px SuoulWM'; const m = ctx.measureText('S'); WM_SIZE = 60 * 32 / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent); }
  const d = ctx.getImageData(1500, 20, 400, 110).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 16) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } r /= n; g /= n; b /= n;
  const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const dd = mx - mn; s = l > .5 ? dd / (2 - mx - mn) : dd / (mx + mn); const R = r / 255, G = g / 255, B = b / 255; h = mx === R ? (G - B) / dd + (G < B ? 6 : 0) : mx === G ? (B - R) / dd + 2 : (R - G) / dd + 4; h /= 6; }
  const dark = (.2126 * r + .7152 * g + .0722 * b) / 255 < .5;
  ctx.font = `italic 600 ${WM_SIZE}px SuoulWM`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = `hsla(${h * 360},${Math.min(s, .4) * 100}%,${dark ? 90 : 22}%,${dark ? .8 : .72})`; ctx.shadowColor = dark ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.4)'; ctx.shadowBlur = 8;
  ctx.fillText((window.EP_CFG || {}).wm ?? '— Suoul', 1864, 84); ctx.restore(); }
