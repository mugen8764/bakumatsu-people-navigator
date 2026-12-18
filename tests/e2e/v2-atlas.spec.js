const AxeBuilder = require('@axe-core/playwright').default;
const { expect, test } = require('../support/test.cjs');
const { sources } = require('../../data.json');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const crossBrowser = { tag: '@cross-browser' };
const kinmon = '1864-kinmon';
const satcho = '1866-satcho';

async function openAtlas(page) {
  await page.goto('/preview.html');
  await expect(page.locator('#scene')).toHaveValue(kinmon);
  await expect(page.locator('#limit')).toHaveValue(kinmon);
  await expect(page.locator('#center')).toContainText('薩摩藩');
}

async function openEvidence(page, sourceId) {
  const evidence = page.locator('#detail details.evidence').filter({
    has: page.locator(`a[href="${sources[sourceId].url}"]`)
  }).first();
  await expect(evidence).toBeVisible();
  if (!(await evidence.evaluate(item => item.open))) await evidence.locator('summary').press('Enter');
  await expect(evidence.locator(`a[target="_blank"][href="${sources[sourceId].url}"]`)).toBeVisible();
}

test('atlas: follow a faction to an incident, person and evidence, then recover the filter', crossBrowser, async ({ page }) => {
  await openAtlas(page);
  await page.locator('#filter').selectOption('incident');
  const node = name => page.locator('#network .node').filter({ hasText: name });
  await node('禁門の変').click();
  await expect(page.locator('#center')).toContainText('禁門の変');
  await expect(page.locator('#filter')).toHaveValue('all');
  await node('桂小五郎').press('Enter');
  await expect(page.locator('#center')).toContainText('桂小五郎');
  await openEvidence(page, 'kyoto_kido_1862');
  await page.locator('#back').press('Enter');
  await expect(page.locator('#center')).toContainText('禁門の変');
  await page.locator('#back').press('Enter');
  await expect(page.locator('#center')).toContainText('薩摩藩');
  await expect(page.locator('#scene')).toHaveValue(kinmon);
  await expect(page.locator('#filter')).toHaveValue('incident');
  await expect(node('禁門の変')).toBeVisible();
});

test('A1/A7: the limit gates both search and the two-scene comparison', crossBrowser, async ({ page }) => {
  await openAtlas(page);
  const query = page.locator('#query');
  await query.fill('かつらこごろう');
  await expect(page.locator('#results button').filter({ hasText: '桂小五郎' })).toBeVisible();
  await expect(page.locator('#results')).not.toContainText('木戸孝允');
  await query.fill('薩長盟約');
  await expect(page.locator('#results button').filter({ hasText: '薩長盟約' })).toHaveCount(0);
  await query.clear();
  await page.locator('#compareTab').click();
  const comparison = page.locator('#comparison');
  await expect(comparison).toBeVisible();
  await expect(comparison).not.toContainText(/盟約|接近・提携/);
  await page.locator('#graphTab').click();
  await page.locator('#limit').selectOption(satcho);
  await page.locator('#compareTab').click();
  await expect(comparison).toBeVisible();
  for (const label of ['禁門の変', '敵対', '薩長盟約', '接近・提携']) await expect(comparison).toContainText(label);
  await page.locator('#limit').selectOption(kinmon);
  await expect(page.locator('#stage')).not.toContainText(/盟約|接近・提携/);
});

test('A2: the two 1863 scenes and the three 1868 scenes remain selectable separately', async ({ page }) => {
  await openAtlas(page);
  const scene = page.locator('#scene');
  await scene.selectOption('1863-joi');
  await expect(scene).toHaveValue('1863-joi');
  await scene.selectOption('1863-aug18');
  await expect(scene).toHaveValue('1863-aug18');
  await page.locator('#filter').selectOption('incident');
  await expect(page.locator('#network .node').filter({ hasText: '八月十八日の政変' })).toBeVisible();
  await page.locator('#limit').selectOption('1868-tohoku');
  for (const id of [satcho, '1866-expedition', '1868-toba', '1868-edo', '1868-tohoku']) {
    await scene.selectOption(id);
    await expect(scene).toHaveValue(id);
  }
});

async function checkLayout(page, width) {
  await expect(page.locator('#network .node').first()).toBeVisible();
  const layout = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll('#network .edge, #network .node, #center')]
      .filter(item => item.getClientRects().length)
      .map(item => ({ text: item.innerText, box: item.getBoundingClientRect() }));
    const overlaps = [];
    for (const [i, { text, box }] of boxes.entries()) {
      for (const other of boxes.slice(i + 1)) {
        const b = other.box;
        if (Math.min(box.right, b.right) > Math.max(box.left, b.left) + 1
          && Math.min(box.bottom, b.bottom) > Math.max(box.top, b.top) + 1) overlaps.push([text, other.text]);
      }
    }
    const graph = document.querySelector('#network').getBoundingClientRect();
    const detail = document.querySelector('#detail').getBoundingClientRect();
    return { overlaps, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      below: detail.top >= graph.bottom - 1, right: detail.left >= graph.right - 1 };
  });
  expect(layout.overlaps).toEqual([]);
  expect(layout.overflow).toBe(false);
  if (width <= 390) expect(layout.below).toBe(true);
  if (width === 1280) expect(layout.right).toBe(true);
  expect(layout.below || layout.right).toBe(true);
}

for (const width of [320, 390, 768, 1280]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`A8: graph and list expose the same evidence at ${width}px in ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await openAtlas(page);
      await checkLayout(page, width);
      for (const view of ['network', 'list']) {
        if (view === 'list') {
          await page.locator('#graphTab').press('Tab');
          await expect(page.locator('#listTab')).toBeFocused();
          await page.keyboard.press('Enter');
        }
        const edge = page.locator(`#${view} .edge`).filter({ hasText: '敵対' });
        await expect(edge).toBeVisible();
        await edge.press('Enter');
        await expect(page.locator('#detail')).toContainText('敵対');
        await openEvidence(page, 'kyoto_kinmon');
        if (width === 320 || width === 1280) {
          const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
          expect(audit.violations.map(({ id, nodes }) => [id, nodes.map(node => node.target)])).toEqual([]);
        }
      }
    });
  }
}

test('A8: 1280×900 reflows to the CSS viewport at 200% zoom', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openAtlas(page);
  await page.setViewportSize({ width: 640, height: 450 });
  await checkLayout(page, 640);
  await page.locator('#listTab').press('Enter');
  await page.locator('#list .node').filter({ hasText: '長州藩' }).first().press('Enter');
  await expect(page.locator('#detail')).toContainText('長州藩');
});

test('the preview works under the release CSP without changing a saved v1 visit', async ({ page }) => {
  const headers = readFileSync(join(process.env.STATIC_SITE_ROOT || '.', '_headers'), 'utf8');
  const policy = headers.match(/Content-Security-Policy: (.*)/)[1];
  const violations = [];
  page.on('console', m => { if (/Content Security Policy/i.test(m.text())) violations.push(m.text()); });
  await page.route('**/preview.html', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'Content-Security-Policy': policy } });
  });
  await page.goto('/#scene=1863-aug18&view=factions&faction=会津藩');
  await expect(page.locator('#view-factions')).toBeVisible();
  const before = await page.evaluate(() => ({ ...localStorage }));
  await openAtlas(page);
  await page.locator('#network .node').filter({ hasText: '禁門の変' }).click();
  await page.locator('#network .edge').filter({ hasText: '背景' }).first().click();
  await expect(page.locator('#detail')).toContainText('進発への慎重論');
  await openEvidence(page, 'kyoto_kido_1862');
  await expect(page.locator('body')).not.toContainText(/木戸孝允|西郷隆盛|薩長盟約|薩長同盟/);
  expect(await page.evaluate(() => ({ ...localStorage }))).toEqual(before);
  expect(violations).toEqual([]);
});
