const AxeBuilder = require('@axe-core/playwright').default;
const { expect, test } = require('../support/test.cjs');
const { incidents, sources } = require('../../data.json');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const crossBrowser = { tag: '@cross-browser' };
const kinmon = '1864-kinmon';
const satcho = '1866-satcho';
const guideIds = ['kinmon-conflict', 'first-choshu-expedition', 'ikedaya', 'shimonoseki-1864', 'tenguto-uprising-westward'];
const eventButton = (page, id) => page.locator(`.event-guide [data-id="${id}"]`);

async function openAtlas(page) {
  await page.goto('/preview.html');
  await expect(page.locator('#scene')).toHaveValue(kinmon);
  await expect(page.locator('#limit, [data-advance]')).toHaveCount(0);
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

async function checkSources(page, heading, sourceIds) {
  const evidence = page.locator('#detail .evidence').filter({ has: page.locator('summary', { hasText: heading }) });
  await evidence.locator('summary').press('Enter');
  const links = evidence.locator('a:visible');
  await expect(links).toHaveCount(sourceIds.length);
  expect(await links.evaluateAll(items => items.map(a => a.getAttribute('href')))).toEqual(sourceIds.map(id => sources[id].url));
}

async function checkIncidentReturn(page, view) {
  await expect(page.locator('#detail h2')).toHaveText('禁門の変');
  const target = page.locator(view === 'list' ? '#list h2' : '#center');
  await expect(target).toHaveText(view === 'list' ? '禁門の変の関係' : '禁門の変');
  await expect(target).toBeFocused();
  await expect(target).toBeInViewport({ ratio: 1 });
}

test('the faction guide is separate from every page of relations and exposes all contemporary events and their own sources', async ({ page }) => {
  await openAtlas(page);
  const guide = page.getByRole('region', { name: /同じ時期の事件/ });
  await expect(guide).not.toContainText('参加の有無');
  await expect(guide.locator('line,[data-edge]')).toHaveCount(0);
  await expect(page.locator('.pager')).toContainText('1 / 2');
  const direct = [];
  for (let i = 0; i < 2; i++) {
    await expect(page.locator('#network [data-go=incident]')).toHaveCount(0);
    direct.push(...await page.locator('#network .edge').allTextContents());
    await page.getByRole('button', { name: '次の関係' }).click();
  }
  await page.locator('#moreEvents').press('Enter');
  await eventButton(page, 'ikedaya').press('Enter');
  await expect(page.locator('#center')).toHaveText('池田屋事件');
  const detail = page.locator('#detail');
  for (const [name, role] of [['近藤勇', '現場'], ['松平容保', '背景']]) {
    await expect(detail.getByRole('button', { name: name + '（' + role + '）を中心に' })).toHaveText(name);
    await expect(detail.getByRole('button', { name: name + '・' + role + 'の根拠' })).toHaveText(role);
  }
  await page.goBack();
  await expect(eventButton(page, 'ikedaya')).toBeVisible();
  await page.locator('#listTab').click();
  expect(await page.locator('#list .edge').allTextContents()).toEqual(direct);
  await expect(page.locator('#list [data-go=incident]')).toHaveCount(0);
  await page.locator('#filter').selectOption('person');
  await expect(guide).toHaveCount(0);
  await page.locator('#filter').selectOption('incident');
  for (const view of ['list', 'graph']) {
    if (view === 'graph') await page.locator('#graphTab').press('Enter');
    await expect(page.locator('.chart .edge, .chart line, .pager, .empty')).toHaveCount(0);
    await expect(guide.locator('[data-go]')).toHaveCount(guideIds.length);
    for (const id of guideIds) {
      await eventButton(page, id).press('Enter');
      await expect(page.locator('#detail h2')).toHaveText(incidents[id].title);
      await expect(page.locator('.scene-title')).not.toContainText(/主要人物|近藤勇|土方歳三|松平容保/);
      await checkSources(page, '事件の出典', incidents[id].evidence.sourceIds);
      await page.goBack();
      await expect(guide).toBeVisible();
      await expect(page.locator('.scene-title')).toContainText(/同時期の主要人物.*近藤勇/);
    }
  }
  await page.locator('#mode').selectOption('history');
  await expect(page.locator('#guideTitle')).toContainText('各時点の事件');
  await expect(eventButton(page, 'august18-coup')).toContainText('1863');
  await eventButton(page, 'august18-coup').press('Enter');
  await expect(page.locator('#scene')).toHaveValue('1863-aug18');
  await expect(page.locator('#center')).toContainText('八月十八日の政変');
});

for (const view of ['graph', 'list']) {
  test(`atlas: ${view} shows incident and status sources separately and restores the filtered visit`, crossBrowser, async ({ page }) => {
    await openAtlas(page);
    if (view === 'list') await page.locator('#listTab').press('Enter');
    await page.locator('#filter').selectOption('incident');
    await eventButton(page, 'kinmon-conflict').press('Enter');
    await expect(page.locator('#filter')).toHaveValue('all');
    const chart = page.locator('.chart');
    for (const [name, role] of [['久坂玄瑞', '現場'], ['松平容保', '意思決定'], ['桂小五郎', '背景']]) {
      await expect(chart.getByRole('button', { name: name + '・' + role + 'の根拠' })).toBeVisible();
      await expect(chart.getByRole('button', { name: name + '（' + role + '）を中心に' })).toBeVisible();
    }
    await chart.getByRole('button', { name: '桂小五郎・背景の根拠' }).press('Enter');
    const detail = page.locator('#detail');
    await expect(detail).toContainText('進発への慎重論');
    await expect(detail).toContainText('背景');
    await expect(detail).not.toContainText('現場');
    await checkSources(page, '事件との関係の出典', ['kyoto_kido_1862']);
    await page.goBack();
    await expect(detail.locator('h2')).toHaveText('禁門の変');
    await chart.locator('.node').filter({ hasText: '桂小五郎' }).press('Enter');
    await expect(detail).toBeFocused();
    await expect(detail.locator('h2')).toHaveText('桂小五郎');
    await expect(detail.locator('.origin')).toContainText(/禁門の変.*背景.*進発への慎重論/s);
    await expect(detail).toContainText(/1864年の動向.*所属.*長州藩.*京都潜伏・但馬へ逃走/s);
    await checkSources(page, '事件との関係の出典', ['kyoto_kido_1862']);
    await checkSources(page, '人物の動向の出典', ['kyoto_kido_1862']);
    await page.locator('#back').press('Enter');
    await checkIncidentReturn(page, view);
    await page.locator('#back').press('Enter');
    await expect(detail.locator('h2')).toHaveText('薩摩藩');
    await expect(page.locator('#scene')).toHaveValue(kinmon);
    await expect(page.locator('#filter')).toHaveValue('incident');
    await expect(page.locator('#' + view + 'Tab')).toHaveAttribute('aria-pressed', 'true');
    await expect(eventButton(page, 'kinmon-conflict')).toBeVisible();
  });

  test(`atlas: ${view} incident detail separates names and roles and returns in view on mobile`, crossBrowser, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openAtlas(page);
    if (view === 'list') await page.locator('#listTab').click();
    await page.locator('#filter').selectOption('incident');
    await eventButton(page, 'kinmon-conflict').click();
    const detail = page.locator('#detail');
    const name = detail.getByRole('button', { name: '桂小五郎（背景）を中心に' });
    const role = detail.getByRole('button', { name: '桂小五郎・背景の根拠' });
    await expect(name).toHaveText('桂小五郎');
    await name.press('Tab');
    await expect(role).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(detail.locator('h2')).toHaveText('進発への慎重論');
    await checkSources(page, '事件との関係の出典', ['kyoto_kido_1862']);
    await page.goBack();
    await checkIncidentReturn(page, view);
    await name.click();
    await expect(detail.locator('h2')).toHaveText('桂小五郎');
    await expect(detail.locator('.origin')).toContainText(/禁門の変.*背景.*進発への慎重論/s);
    await checkSources(page, '事件との関係の出典', ['kyoto_kido_1862']);
    await checkSources(page, '人物の動向の出典', ['kyoto_kido_1862']);
    await page.goBack();
    await checkIncidentReturn(page, view);
    await page.goBack();
    await expect(detail.locator('h2')).toHaveText('薩摩藩');
    await expect(page.locator('#filter')).toHaveValue('incident');
    await expect(eventButton(page, 'kinmon-conflict')).toBeInViewport();
  });
}

test('a person remembers the previous incident only for the visit from that incident', crossBrowser, async ({ page }) => {
  await openAtlas(page);
  const origin = page.locator('#detail .origin');
  await page.locator('#moreEvents').click();
  await eventButton(page, 'ikedaya').click();
  await page.locator('#network [data-id=katamori]').click();
  await expect(origin).toContainText(/池田屋事件.*背景/s);
  await checkSources(page, '事件との関係の出典', ['ndl_portrait_kondo_detail']);
  await checkSources(page, '人物の動向の出典', ['ndl_portrait_katamori_detail']);
  await page.locator('#query').fill('松平容保');
  await page.locator('#results [data-id=katamori]').first().press('Enter');
  await expect(origin).toHaveCount(0);
  await page.goBack();
  await expect(origin).toContainText('池田屋事件');
  await page.locator('#network [data-go=person]').first().click();
  await expect(origin).toHaveCount(0);
  await page.goBack();
  await expect(origin).toContainText('池田屋事件');
  await page.locator('#mode').selectOption('history');
  await page.locator('#scene').selectOption('1863-aug18');
  await expect(origin).toHaveCount(0);
  await page.goBack();
  await expect(origin).toContainText('池田屋事件');
  await page.locator('#mode').selectOption('current');
  await page.locator('#scene').selectOption('1863-aug18');
  await expect(page.locator('#detail')).not.toContainText(/池田屋事件との関係|禁門の変との関係/);
  await expect(origin).toHaveCount(0);
});

test('A1/A7: search covers the timeline without changing the current graph, comparison opens directly', crossBrowser, async ({ page }) => {
  await openAtlas(page);
  const query = page.locator('#query');
  await query.fill('かつらこごろう');
  await expect(page.locator('#results button').filter({ hasText: '桂小五郎' })).toBeVisible();
  await expect(page.locator('#results')).not.toContainText('木戸孝允');
  await query.fill('薩長盟約');
  await expect(page.locator('#results [data-id=satcho-agreement]')).toContainText('1866年');
  await expect(page.locator('#scene')).toHaveValue(kinmon);
  await expect(page.locator('#network')).toContainText('敵対');
  await expect(page.locator('#network')).not.toContainText(/接近・提携|薩長盟約/);
  await query.clear();
  await page.locator('#compareTab').click();
  const comparison = page.locator('#comparison');
  await expect(comparison).toBeVisible();
  for (const label of ['禁門の変', '敵対', '薩長盟約', '接近・提携']) await expect(comparison).toContainText(label);
  await page.locator('#earlier').selectOption({ label: '1863年' });
  await expect(comparison.locator('section').first()).toContainText(/1863年.*敵対.*八月十八日の政変/s);
  await expect(comparison.locator('section').last()).toContainText(/1866年.*接近・提携/s);
  await page.locator('#graphTab').click();
  await expect(page.locator('#scene')).toHaveValue(kinmon);
  await expect(page.locator('#network')).not.toContainText(/接近・提携/);
  await query.fill('薩長盟約');
  await page.locator('#results [data-id=satcho-agreement]').press('Enter');
  await expect(page.locator('#scene')).toHaveValue(satcho);
  await expect(page.locator('#center')).toHaveText('薩長盟約');
  await page.goBack();
  await expect(page.locator('#scene')).toHaveValue(kinmon);
  await expect(page.locator('#network')).toContainText('敵対');
});

test('A2: the two 1863 scenes and the three 1868 scenes remain selectable separately', async ({ page }) => {
  await openAtlas(page);
  const scene = page.locator('#scene');
  await scene.selectOption('1863-joi');
  await expect(scene).toHaveValue('1863-joi');
  await scene.selectOption('1863-aug18');
  await expect(scene).toHaveValue('1863-aug18');
  await page.locator('#filter').selectOption('incident');
  await expect(eventButton(page, 'august18-coup')).toHaveText(/八月十八日の政変/);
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

async function checkAccessibility(page) {
  const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(audit.violations.map(({ id, nodes }) => [id, nodes.map(node => node.target)])).toEqual([]);
}

async function checkKinmon(page, width) {
  await eventButton(page, 'kinmon-conflict').press('Enter');
  await checkLayout(page, width);
  const patterns = [];
  for (const [type, role] of [['onsite', '現場'], ['decision', '意思決定'], ['context', '背景']]) {
    const legend = page.locator('.legend .sample').filter({ hasText: role });
    const pattern = await legend.locator('line').evaluate(l => getComputedStyle(l).strokeDasharray);
    await expect(page.locator(`#network line.${type}`).first()).toHaveCSS('stroke-dasharray', pattern);
    await expect(page.locator(`#network .edge.${type}`).first()).toContainText(role);
    patterns.push(pattern);
  }
  expect(new Set(patterns).size).toBe(3);
  if (width === 320 || width === 1280) await checkAccessibility(page);
  await page.locator('#network [data-id=kido]').press('Enter');
  await checkLayout(page, width);
  await expect(page.locator('#detail .origin')).toContainText('進発への慎重論');
  await expect(page.locator('#detail .origin')).toBeInViewport();
  await checkSources(page, '事件との関係の出典', ['kyoto_kido_1862']);
  await checkSources(page, '人物の動向の出典', ['kyoto_kido_1862']);
  if (width === 320 || width === 1280) await checkAccessibility(page);
}

for (const width of [320, 390, 768, 1280]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`A8: graph and list expose the same evidence at ${width}px in ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 320 ? 640 : width === 390 ? 844 : 900 });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await openAtlas(page);
      await checkLayout(page, width);
      await expect(page.locator('.hint')).toHaveCount(0);
      await expect(page.locator('#network .edge').first()).toHaveAccessibleName(/の根拠/);
      await expect(eventButton(page, 'kinmon-conflict')).toBeInViewport({ ratio: 1 });
      await checkKinmon(page, width);
      await page.goBack();
      await checkIncidentReturn(page, 'graph');
      await page.goBack();
      await expect(page.locator('#center')).toContainText('薩摩藩');
      for (const view of ['network', 'list']) {
        if (view === 'list') {
          await page.locator('#graphTab').press('Tab');
          await expect(page.locator('#mapTab')).toBeFocused();
          await page.keyboard.press('Tab');
          await expect(page.locator('#listTab')).toBeFocused();
          await page.keyboard.press('Enter');
        }
        const edge = page.locator(`#${view} .edge`).filter({ hasText: '敵対' });
        await expect(edge).toBeVisible();
        await edge.press('Enter');
        await expect(page.locator('#detail')).toContainText('敵対');
        await openEvidence(page, 'kyoto_kinmon');
        if (width === 320 || width === 1280) await checkAccessibility(page);
      }
    });
  }
}

test('A8: 1280×900 reflows to the CSS viewport at 200% zoom', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openAtlas(page);
  await page.setViewportSize({ width: 640, height: 450 });
  await checkLayout(page, 640);
  await checkKinmon(page, 640);
  await page.goBack();
  await checkIncidentReturn(page, 'graph');
  await page.goBack();
  await expect(page.locator('#center')).toContainText('薩摩藩');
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
  await page.locator('#mode').press('Tab');
  await expect(eventButton(page, 'kinmon-conflict')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.locator('#network .edge').filter({ hasText: '背景' }).first().click();
  await expect(page.locator('#detail')).toContainText('進発への慎重論');
  await openEvidence(page, 'kyoto_kido_1862');
  await page.locator('#detail .primary').click();
  await expect(page.locator('#detail .origin')).toContainText('進発への慎重論');
  await checkSources(page, '人物の動向の出典', ['kyoto_kido_1862']);
  await expect(page.locator('#detail h2')).toHaveText('桂小五郎');
  await expect(page.locator('#network')).not.toContainText(/木戸孝允|西郷隆盛|薩長盟約|薩長同盟/);
  await page.locator('#mapTab').click();
  await expect(page.locator('.geo .japan').first()).toBeAttached();
  expect(await page.evaluate(() => ({ ...localStorage }))).toEqual(before);
  expect(violations).toEqual([]);
});

test('long names and dates fit alongside the center and the other controls', async ({ page }) => {
  for (const [width, scene, kind, id] of [
    [320, '1862-bunkyu', 'faction', 'foreign-powers'],
    [390, '1864-kinmon', 'faction', 'foreign-powers'],
    [768, '1858-ansei', 'incident', 'shogun-succession-1858'],
    [1024, '1865-choshu', 'incident', 'kameyama-shachu-procurement'],
    [1280, '1865-choshu', 'person', 'glover']
  ]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`/preview.html#scene=${scene}&${kind}=${id}`);
    await expect(page.locator('#scene')).toHaveValue(scene);
    await checkLayout(page, width);
  }
});
