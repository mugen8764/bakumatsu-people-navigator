// Optional review images. Keep them separate from the regression snapshots.
const { chromium } = require('@playwright/test');
const { startStaticServer } = require('./static-server.cjs');
const path = require('node:path');
const assert = require('node:assert/strict');

async function capture(browser, width, directory) {
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 900 },
    colorScheme: 'light', reducedMotion: 'reduce', locale: 'ja-JP'
  });
  const root = 'http://127.0.0.1:' + (process.env.PLAYWRIGHT_PORT || 4173);
  async function record(view) {
    await page.locator('#view-' + view).waitFor();
    await page.evaluate(() => document.fonts.ready);
    const target = { factions: '#factionDetail', people: '#personDetail', events: '#eventDetailTitle',
      relations: width === 390 ? '#relationMobile' : '#relationGraph' }[view];
    await page.locator(target).evaluate(element => window.scrollBy({
      top: element.getBoundingClientRect().top - document.querySelector('.tabs-shell').offsetHeight - 16,
      behavior: 'instant'
    }));
    await page.screenshot({ path: path.join(directory, 'v1-' + width + '-' + view + '.png'), animations: 'disabled' });
  }
  await page.goto(root + '/#scene=1864-kinmon&view=factions&person=saigo&faction=薩摩藩');
  await record('factions');
  for (const [name, id] of [['川路正之進', 'kawaji'], ['川路聖謨', 'kawaji-toshiakira'], ['桂小五郎', 'kido']]) {
    const input = page.locator('#globalSearch');
    await input.fill(name);
    await input.press('ArrowDown');
    await input.press('Enter');
    assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('person'), id);
    assert.equal(await page.locator('#personDetail .detail-title').innerText(), name);
  }
  await record('people');
  await page.locator('#tab-relations').click();
  await record('relations');
  await page.goto(root + '/#scene=1864-kinmon&view=events&event=ikedaya');
  await record('events');
  await page.close();
}

async function main() {
  const directory = process.argv[2];
  if (!directory) throw new Error('Specify a local review directory.');
  const server = await startStaticServer();
  try {
    const browser = await chromium.launch();
    try {
      for (const width of [1280, 390]) await capture(browser, width, directory);
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
