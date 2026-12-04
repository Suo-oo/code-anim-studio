// 封面：node covers.js <url> <输出目录>  → cover_4x3.png (1440×1080) / cover_3x4.png (1080×1440)
const { chromium } = require('playwright'); const fs = require('fs');
const [,, url, dir = '.'] = process.argv;
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(url); await p.waitForFunction(() => window.mainReady, null, { timeout: 180000 }); await p.evaluate(() => window.loadAll && loadAll());
  for (const k of ['4x3', '3x4']) { const d = await p.evaluate(k => renderCover(k), k); fs.writeFileSync(`${dir}/cover_${k}.png`, Buffer.from(d.split(',')[1], 'base64')); }
  await b.close(); console.log('done'); })();
