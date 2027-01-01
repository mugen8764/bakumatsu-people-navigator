const { expect, test } = require('../support/test.cjs');
const AxeBuilder = require('@axe-core/playwright').default;
const data = require('../../data.json');
const { scenes, incidents } = data;
const cross = { tag: '@cross-browser' };
const delay = 8000;
const kinmon = '1864-kinmon';
const battle = 'kinmon-conflict';
const preview = '/preview.html';
const start = preview + '#view=map&scene=1853-blackships';
const player = page => page.locator('#play');
const next = page => page.locator('[data-step="1"]');
const previous = page => page.locator('[data-step="-1"]');

async function frozenTime(page) {
  await page.clock.install({ time: new Date('2026-12-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-01T00:01:00Z'));
}

async function scene(page, index) {
  const s = scenes[index];
  await expect(page.locator('#scene')).toHaveValue(s.id);
  await expect(page.locator('#scrub')).toHaveValue(String(index));
  await expect(page.locator('#ordinal')).toHaveText(`${index + 1} / ${scenes.length}`);
  await expect(page.locator('#mapTitle')).toHaveText(s.title);
  await expect(page.locator('.map-date')).toContainText(s.date);
  await expect(page.locator('#mapHeading .intro')).toHaveText(s.id === '1866-satcho' ? data.events[s.event].description : s.summary);
  const ids = await page.locator('#mapPlaces button').evaluateAll(items => items.map(b => b.dataset.place));
  expect(ids).toEqual(data.events[s.event].places);
  await expect(page.locator('#geography .map-label')).toHaveCount(ids.length);
}

async function noOverflow(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
}

async function accessible(page) {
  const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(audit.violations.map(v => [v.id, v.nodes.map(n => [n.target, n.failureSummary])])).toEqual([]);
}

for (const [width, height, colorScheme] of [[390, 844, 'light'], [1280, 900, 'dark']]) {
  test(`map → Kinmon → Katsura → Satsuma and Choshu → original map at ${width}px`, cross, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await frozenTime(page);
    await page.goto(preview);
    await expect(page.locator('#graphTab')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#mapTab').press('Enter');
    await page.locator('#restart').press('Enter');
    await expect(player(page)).toHaveText('一時停止');
    for (let i = 0; i < 7; i++) await page.clock.fastForward(delay);
    await page.clock.fastForward(3000);
    await player(page).press('Enter');
    await scene(page, 7);
    await page.locator('[data-map-event=kinmon-conflict]').press('Enter');
    await expect(page.locator('#mapTitle')).toHaveText('禁門の変');
    await expect(page.locator('#mapHeading .intro')).toHaveText(incidents[battle].summary);
    const kyoto = page.locator('#geography button[data-place=kyoto]');
    await kyoto.press('Enter');
    const box = () => page.locator('.geo > g').first().getAttribute('transform');
    const before = await box();
    const paused = page.url();
    await page.locator('#mapStory [data-go=incident]').press('Enter');
    await expect(page.locator('#center')).toHaveText('禁門の変');
    await page.locator('#network [data-id=kido]').press('Enter');
    const detail = page.locator('#detail');
    await expect(detail).toBeFocused();
    await expect(detail.locator('h2')).toHaveText('桂小五郎');
    await expect(detail.locator('.intro')).toContainText('長州の政治・交渉責任者');
    await expect(detail.locator('.intro')).toBeInViewport();
    await expect(detail.locator('.origin')).toContainText(/禁門の変.*背景.*進発への慎重論/s);
    await expect(detail.locator('.origin')).not.toContainText('現場');
    await expect(detail).toContainText(/1864年の動向.*長州藩.*京都潜伏・但馬へ逃走/s);
    await page.locator('#compareTab').press('Enter');
    await expect(page.locator('#comparison section').first()).toContainText(/1864年.*敵対.*禁門の変/s);
    await expect(page.locator('#comparison section').last()).toContainText(/1866年.*接近・提携.*薩長盟約/s);
    await page.locator('#comparison section').last().locator('button').press('Enter');
    await expect(page.locator('#scene')).toHaveValue('1866-satcho');
    await expect(page.locator('#network')).toContainText('接近・提携');
    await page.locator('#returnMap').press('Enter');
    await expect(page).toHaveURL(paused);
    await expect(kyoto).toHaveAttribute('aria-pressed', 'true');
    expect(await box()).toBe(before);
    await expect(player(page)).toHaveText('再開');
    await page.clock.fastForward(delay * 2);
    await expect(page.locator('#scene')).toHaveValue(kinmon);
    await player(page).press('Enter');
    await page.clock.fastForward(4900);
    await expect(page.locator('#scene')).toHaveValue(kinmon);
    await page.clock.fastForward(100);
    await scene(page, 8);
    await player(page).press('Enter');
    await noOverflow(page);
  });

  test(`browser history preserves the paused event and zoom after a direct person visit at ${width}px`, cross, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await frozenTime(page);
    await page.goto(preview + '#scene=1864-kinmon&view=map&limit=1853-blackships&incident=kinmon-conflict&place=kyoto');
    await page.locator('#speed').click();
    await player(page).click();
    await page.clock.fastForward(1000);
    await page.locator('.cast [data-id=kido]').click();
    await expect(page.locator('#detail .origin')).toContainText('進発への慎重論');
    await page.locator('#compareTab').click();
    await page.clock.fastForward(delay);
    await page.goBack();
    await expect(page.locator('#detail .origin')).toContainText('禁門の変');
    await page.goBack();
    await expect(page.locator('#scene')).toHaveValue(kinmon);
    await expect(page.locator('#mapTitle')).toHaveText('禁門の変');
    await expect(page.locator('#geography button[data-place=kyoto]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#speed')).toHaveAttribute('aria-pressed', 'true');
    await expect(player(page)).toHaveText('再開');
    await page.goForward();
    await expect(page.locator('#detail .origin')).toContainText('進発への慎重論');
    await page.locator('#back').click();
    await player(page).click();
    await page.clock.fastForward(2990);
    await expect(page.locator('#scene')).toHaveValue(kinmon);
    await page.clock.fastForward(10);
    await scene(page, 8);
  });
}

test('the 16 steps run exactly once, replace history, stop at the end and restart by request', cross, async ({ page }) => {
  await frozenTime(page);
  await page.goto(start);
  await scene(page, 0);
  await expect(previous(page)).toBeDisabled();
  await page.clock.fastForward(delay * 2);
  await scene(page, 0);
  const depth = await page.evaluate(() => history.length);
  await player(page).click();
  for (let i = 1; i < scenes.length; i++) {
    if (i === 4 || i === 11) await page.locator('#speed').click();
    const span = i >= 4 && i < 11 ? delay / 2 : delay;
    await page.clock.fastForward(span - 1);
    await expect(page.locator('#scene')).toHaveValue(scenes[i - 1].id);
    await page.clock.fastForward(1);
    await scene(page, i);
  }
  await expect(player(page)).toHaveText('最初から再生');
  await expect(next(page)).toBeDisabled();
  await page.clock.fastForward(delay * 2);
  await scene(page, 15);
  expect(await page.evaluate(() => history.length)).toBe(depth);
  await player(page).press('Enter');
  await scene(page, 0);
  await expect(player(page)).toHaveText('一時停止');
  await page.clock.fastForward(delay);
  await scene(page, 1);
});

test('manual steps, repeated taps, speed changes and page suspension cannot leave a second clock', cross, async ({ page }) => {
  await frozenTime(page);
  await page.goto(start);
  for (const id of ['1863-joi','1863-aug18','1868-toba','1868-edo','1868-tohoku']) {
    await page.locator('#scene').selectOption(id);
    await scene(page, scenes.findIndex(s => s.id === id));
  }
  await page.goBack();
  await scene(page, 13);
  await page.locator('#back').click();
  await scene(page, 12);
  await previous(page).click();
  await scene(page, 11);
  await player(page).click();
  await page.clock.fastForward(1000);
  await next(page).click();
  await page.clock.fastForward(delay * 2);
  await scene(page, 12);
  await page.evaluate(() => {
    for (let i = 0; i < 9; i++) document.querySelector('#play').click();
    for (let i = 0; i < 5; i++) document.querySelector('#speed').click();
  });
  await page.clock.fastForward(3999);
  await scene(page, 12);
  await page.clock.fastForward(1);
  await scene(page, 13);
  await page.clock.fastForward(500);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.fastForward(delay);
  await scene(page, 13);
  await expect(player(page)).toHaveText('再開');
  await player(page).click();
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.clock.fastForward(delay);
  await scene(page, 13);
  await page.reload();
  await scene(page, 13);
  await expect(player(page)).toHaveText('再開');
});

test('the coast is deferred and its failure leaves the dated list, sources and keyboard controls usable', cross, async ({ page }) => {
  let calls = 0;
  await page.route(/\/map-data\.js/, route => { calls++; return route.abort(); });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(preview);
  await expect(page.locator('#center')).toBeVisible();
  expect(calls).toBe(0);
  await page.locator('#mapTab').press('Enter');
  await expect(page.locator('#geography')).toContainText('地点一覧');
  await page.locator('[data-map-event=kinmon-conflict]').press('Enter');
  await page.locator('#mapPlaces [data-place=kyoto]').press('Enter');
  await expect(page.locator('#mapPlaces')).toContainText('朝廷と幕末政局の中心');
  await page.locator('#mapPlaces .place-entry summary').press('Enter');
  await expect(page.locator('#mapPlaces .place-entry a').first()).toBeVisible();
  await page.locator('#mapStory summary').press('Enter');
  await expect(page.locator('#mapStory a').first()).toHaveAttribute('href', data.sources[incidents[battle].evidence.sourceIds[0]].url);
  await page.locator('#scrub').press('ArrowRight');
  await expect(page.locator('#scene')).toHaveValue('1865-choshu');
  await page.locator('#scene').selectOption('1867-taisei');
  await page.locator('[data-map-event=paris-exposition-1867]').press('Enter');
  await expect(page.locator('#mapPlaces [data-place=paris]')).toContainText('地図の範囲外');
  await noOverflow(page);
  expect(calls).toBe(1);
});

for (const width of [320, 390, 768, 1280]) {
  for (const colorScheme of ['light','dark']) {
    test(`map and comparison are readable at ${width}px in ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 320 ? 640 : width === 390 ? 844 : 900 });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto(preview + '#scene=1864-kinmon&view=map&person=kido&via=kinmon-conflict');
      await expect(page.locator('#geography button[data-place=kyoto]')).toBeVisible();
      await expect(page.locator('.map-legend')).toContainText('人物ゆかりの地');
      await expect(page.locator('#geography .glow').first()).toHaveCSS('animation-name', 'none');
      await noOverflow(page);
      await accessible(page);
      await page.locator('#compareTab').click();
      await noOverflow(page);
      await accessible(page);
      if (width === 1280) {
        await page.setViewportSize({ width: 640, height: 450 });
        await page.locator('#returnMap').press('Enter');
        await noOverflow(page);
        await expect(player(page)).toBeInViewport();
      }
    });
  }
}

test('every selectable incident has its own dates, cast, evidence, location list and caution', async ({ page }) => {
  await page.goto(start);
  await expect(page.locator('#geography .geo')).toBeVisible();
  const failures = await page.evaluate(() => {
    const data = window.BM_DATA;
    const errors = [];
    const $ = selector => document.querySelector(selector);
    const all = selector => [...document.querySelectorAll(selector)];
    for (const incident of Object.values(data.incidents)) {
      $('#scene').value = incident.sceneId;
      $('#scene').dispatchEvent(new Event('change', { bubbles: true }));
      $(`[data-map-event="${incident.id}"]`).click();
      const locations = all('#mapPlaces button').map(b => b.dataset.place);
      const people = all('#mapStory .cast button').map(b => b.dataset.id);
      const sources = all('#mapStory .evidence a').map(a => a.href);
      const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      if ($('#mapTitle').textContent !== incident.title || !$('.map-date').textContent.includes(incident.date)
        || !incident.summary.startsWith($('#mapHeading .intro').textContent)
        || !equal(locations, incident.placeIds) || !equal(people, incident.participants.map(p => p.personId))
        || !equal(sources, incident.evidence.sourceIds.map(id => new URL(data.sources[id].url).href))
        || (incident.evidence.reviewStatus === 'disputed') !== !!$('.map-date .caution')
        || $('.geo line:not(.spot line)')) errors.push(incident.id);
    }
    return errors;
  });
  expect(failures).toEqual([]);
});

test('late geography never changes the active incident, keyboard focus or zoom choice', async ({ page }) => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route(/\/map-data\.js/, async route => { await gate; await route.continue(); });
  await page.goto(preview);
  await page.locator('#mapTab').press('Enter');
  await page.locator('[data-map-event=kinmon-conflict]').press('Enter');
  const button = page.locator('#mapPlaces [data-place=kyoto]');
  await button.press('Enter');
  await expect(button).toBeFocused();
  release();
  await expect(page.locator('#geography button[data-place=kyoto]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#mapTitle')).toHaveText('禁門の変');
  await expect(button).toBeFocused();
});

test('missing projection code leaves the graph, list and time controls accessible', async ({ page }) => {
  await page.route(/\/src\/map\.js/, route => route.abort());
  await page.goto(preview);
  await expect(page.locator('#network')).toContainText('敵対');
  await page.locator('#mapTab').press('Enter');
  await expect(page.locator('#geography')).toContainText('地点一覧');
  await next(page).press('Enter');
  await expect(page.locator('#mapTitle')).toHaveText('長州藩政の転換');
  await page.locator('#listTab').press('Enter');
  await expect(page.locator('#list')).toContainText('接近');
});
