// 无头浏览器截图工具（开发自检用）
// 用法: node tools/shot.mjs --url <url> --out shots/a.png [--w 1600 --h 900] [--wait 1500] [--ready] [--eval "js"] [--clip x,y,w,h]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const flag = (k) => argv.includes('--' + k);
const url = arg('url');
const out = arg('out', 'shots/shot.png');
const w = +arg('w', 1600), h = +arg('h', 900);
const wait = +arg('wait', 1200);
const evalJs = arg('eval');
const clip = arg('clip');
const full = flag('full');
if (!url) { console.error('missing --url'); process.exit(2); }
fs.mkdirSync(path.dirname(out), { recursive: true });

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  protocolTimeout: 600000,
  args: ['--no-sandbox', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars', `--window-size=${w},${h}`],
});
const logs = [];
try {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  page.on('console', (m) => { const t = m.type(); if (t === 'error' || t === 'warning' || flag('log')) logs.push(`[${t}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push('[pageerror] ' + (e.stack || e.message)));
  // 模块编译失败（500/404）时把响应正文打印出来，方便直接定位错误
  page.on('response', async (res) => {
    if (res.status() >= 400 && !/favicon/.test(res.url())) {
      let body = '';
      try { body = (await res.text()).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 900); } catch { /* 忽略 */ }
      logs.push(`[http ${res.status()}] ${res.url()} ${body}`);
    }
  });
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  if (flag('ready')) await page.waitForFunction('window.__ready === true', { timeout: +arg('timeout', 120000) });
  if (evalJs) { const r = await page.evaluate(evalJs); if (r !== undefined) console.log('eval ->', JSON.stringify(r)); }
  await new Promise((r) => setTimeout(r, wait));
  // --pause：截图前停掉渲染循环（画布保留最后一帧），软件渲染下能大幅缩短截图耗时
  if (flag('pause')) { await page.evaluate('window.__sg && (window.__sg.world.paused = true)'); await new Promise((r) => setTimeout(r, 300)); }
  const opt = { path: out, fullPage: full };
  if (clip) { const [x, y, cw, ch] = clip.split(',').map(Number); opt.clip = { x, y, width: cw, height: ch }; }
  // 软件渲染下截图偶发超时或页面脱附，重试几次
  let shotErr = null;
  for (let i = 0; i < 4; i++) {
    try { await page.screenshot(opt); shotErr = null; break; } catch (e) { shotErr = e; await new Promise((r) => setTimeout(r, 1500)); }
  }
  if (shotErr) throw shotErr;
  if (logs.length) console.log(logs.slice(0, 40).join('\n'));
  console.log('saved', out);
} catch (e) {
  if (logs.length) console.log(logs.slice(0, 40).join('\n'));
  throw e;
} finally {
  await browser.close();
}
