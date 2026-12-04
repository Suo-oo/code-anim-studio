// 渲染：node render.js <url> <out.mp4> <t0> <t1> <fps>
// 定帧：node render.js <url> <前缀> <t1,t2,...> 0 0 stills   → <前缀>_<t>.jpg
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const [,, url, out, t0s, t1s, fpsS, mode] = process.argv;
if (!url || !out) { console.log('用法: node render.js <url> <out> <t0> <t1> <fps> [stills]'); process.exit(1); }
const t0 = +t0s, t1 = +t1s, fps = +fpsS;
(async () => {
  const b = await chromium.launch({ args: ['--disable-web-security', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  let errs = 0;
  p.on('console', m => { const s = m.text(); if (!/GPU stall|ReadPixels|willReadFrequently|favicon|404/.test(s)) console.log('PAGE', s); });
  p.on('pageerror', e => { errs++; console.log('ERR', e.message); });
  await p.goto(url, { timeout: 180000 }); await p.waitForFunction(() => window.mainReady, null, { timeout: 180000 }); await p.evaluate(() => window.loadAll && window.loadAll());
  if (errs) { console.log('页面有报错，停止渲染'); await b.close(); process.exit(2); }
  if (mode === 'stills') {
    for (const t of t0s.split(',').map(Number)) { const d = await p.evaluate(t => { renderFrame(t); return document.getElementById('c').toDataURL('image/jpeg', .9); }, t);
      fs.writeFileSync(`${out}_${t.toFixed(2)}.jpg`, Buffer.from(d.split(',')[1], 'base64')); }
    await b.close(); console.log('done'); return;
  }
  const tmp = out.replace(/\.mp4$/, '.tmp.mp4');
  const ff = spawn('ffmpeg', ['-y', '-nostdin', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'fast', '-crf', '12', '-pix_fmt', 'yuv420p', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round((t1 - t0) * fps); const st = Date.now();
  for (let i = 0; i < n; i++) {
    const t = t0 + i / fps;
    const d = await p.evaluate(t => { renderFrame(t); return document.getElementById('c').toDataURL('image/jpeg', .94); }, t);
    if (!ff.stdin.write(Buffer.from(d.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 60 === 0 || i === n - 1) console.log('frame', i, '/', n, ((Date.now() - st) / (i + 1)).toFixed(0), 'ms/f');
  }
  ff.stdin.end(); const code = await new Promise(r => ff.on('close', r)); await b.close();
  if (code === 0 && !errs) { fs.renameSync(tmp, out); console.log('done'); } else { console.log('FAIL ffmpeg', code, 'pageerrors', errs); process.exit(3); }
})();
