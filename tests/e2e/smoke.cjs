// Oberflächentest: alle Bereiche bei 360/390/768/1280/1440/1920 px, ohne JS-Fehler und ohne waagerechtes Scrollen.
// Start: python3 -m http.server 8790 -d public  &&  node tests/e2e/smoke.cjs
const { chromium } = require('playwright');
const BASE = process.env.JME_URL || 'http://localhost:8790/';
(async () => {
  const b = await chromium.launch(); let fail = 0;
  const live = await (await fetch(BASE + 'data/live.json')).json();
  const jp = live.jackpots[0].jackpotId, cas = live.jackpots.find(x => x.casinoId).casinoId;
  for (const w of [360, 390, 768, 1280, 1440, 1920]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/tile|Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await p.goto(BASE); await p.waitForTimeout(800);
    const routes = await p.$$eval('#nav a', a => a.map(x => x.getAttribute('href')));
    if (routes.length !== 12) { console.log(`${w}px: ${routes.length} statt 12 Navigationspunkte`); fail++; }
    for (const r of [...routes, '#jackpot/' + jp, '#casino/' + cas]) {
      errs.length = 0; await p.goto(BASE + r); await p.waitForTimeout(600);
      const i = await p.evaluate(() => ({ h1: !!document.querySelector('#view h1'), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      const bad = [!i.h1 && 'keine Überschrift', i.sw > i.cw + 1 && `waagerechtes Scrollen (${i.sw}>${i.cw})`, ...errs].filter(Boolean);
      if (bad.length) { fail++; console.log(`FEHLER ${w}px ${r}: ${bad.join('; ')}`); }
    }
    await p.close(); console.log(`${w}px geprüft`);
  }
  await b.close(); process.exit(fail ? 1 : 0);
})();
