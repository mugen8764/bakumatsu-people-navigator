const { expect, test } = require('../support/test.cjs');
const { incidents, sources } = require('../../data.json');

const crossBrowser = { tag: '@cross-browser' };

test('the old event route separates the date of the audience from Iesada’s later status', crossBrowser, async ({ page }) => {
  await page.goto('/#event=friendship-treaty-1854');
  const nav = page.getByRole('navigation', { name: '和親から通商までをたどる' });
  await expect(nav.locator('li')).toHaveText([/^1854年/, /^1856年/, /^1857年/, /^1858年/]);
  await nav.locator('[data-related-event=harris-audience-1857]').click();
  await page.locator('[data-event-person=iesada]').click();
  await expect(page.locator('.person-incident > p')).toHaveText([
    /^1857年12月7日/, '第13代将軍', /ハリスの謁見を受けた/
  ]);
  await expect(page.locator('#personDetail .detail-head')).toContainText(/1858年の役職.*死去/);
});

test('Hashima stays selected while the coastline loads on the first visit to the map', async ({ page }) => {
  const { promise, resolve } = Promise.withResolvers();
  let requests = 0;
  await page.route('**/map-data.js*', async route => {
    requests++;
    await promise;
    await route.continue();
  });
  await page.goto('/#event=satsuma-britain-1863');
  await page.getByRole('navigation', { name: '薩摩藩と英国の関係をたどる' })
    .locator('[data-related-event=satsuma-mission-1865]').click();
  expect(requests).toBe(0);
  await page.locator('#eventToMap').click();
  const place = page.locator('[data-map-place-name=hashima]');
  await place.press('Enter');
  await expect(place).toHaveAttribute('aria-pressed', 'true');
  resolve();
  await expect(page.locator('[data-map-place=hashima]')).toHaveAttribute('aria-pressed', 'true');
  await expect(place).toBeFocused();
  expect(requests).toBe(1);
});

async function openSources(detail, heading) {
  const evidence = detail.locator('.evidence').filter({ hasText: heading });
  await evidence.locator('summary').press('Enter');
  const links = evidence.locator('a');
  await expect(links.first()).toBeVisible();
  return links.evaluateAll(items => items.map(a => a.getAttribute('href')));
}

for (const [width, height, colorScheme] of [[1280, 900, 'light'], [320, 640, 'dark']]) {
  test.describe(`M3 at ${width}px in ${colorScheme}`, () => {
    test.use({ viewport: { width, height }, colorScheme, contextOptions: { reducedMotion: 'reduce' } });

    test.beforeEach(async ({ page }) => {
      await page.goto('/preview.html');
      await expect(page.locator('#scene')).toHaveValue('1864-kinmon');
    });

    test('the audience keeps its own date, direction and evidence within the 1858 scene', crossBrowser, async ({ page }) => {
      const query = page.locator('#query');
      const detail = page.locator('#detail');
      await page.locator('#scene').selectOption('1858-ansei');
      await expect(page.locator('#scene')).toHaveValue('1858-ansei');
      await expect(detail.locator('[data-id=harris-arrival-1856]')).toHaveCount(0);
      await query.fill('ハリス');
      const results = page.locator('#results [data-go=incident]');
      await expect(results).toHaveText([/ハリスの下田着任.*1856年/s, /ハリスの将軍謁見.*1857年/s, /日米修好通商条約.*1858年/s]);
      await results.nth(1).press('Enter');
      await expect(page.locator('#scene')).toHaveValue('1858-ansei');
      await expect(detail).toContainText('1857年12月7日');
      await expect(detail.locator('article b')).toHaveText('ハリス → 徳川家定');
      await expect(detail).not.toContainText(/死去|署名者/);

      await page.locator('#network [data-id=iesada]').press('Enter');
      const origin = detail.locator('.origin');
      await expect(origin).toContainText('1857年12月7日');
      await expect(origin).toContainText('現場');
      // A collapsed source locator may cover multiple years of the biography.
      await expect(origin).not.toContainText(/死去|継嗣/, { useInnerText: true });
      await expect(detail).toContainText('1858年の動向');
      const role = incidents['harris-audience-1857'].participants.find(p => p.personId === 'iesada');
      const audience = await openSources(detail, '事件との関係の出典');
      expect(audience).toEqual(role.evidence.sourceIds.map(id => sources[id].url));
      const status = await openSources(detail, '人物の動向の出典');
      expect(status).toEqual([sources.dictionary_iesada.url]);
      expect(audience).not.toEqual(status);

      await page.locator('#back').press('Enter');
      await expect(page.locator('#center')).toContainText('ハリスの将軍謁見');
      await expect(page.locator('#center')).toBeInViewport();
      await page.locator('#scene').selectOption('1854-treaty');
      await expect(page.locator('#network')).not.toContainText(/ハリス|将軍謁見/);
      await query.fill('ハリス');
      await expect(page.locator('#results')).toBeVisible();
      await expect(page.locator('#results [data-id=harris]')).toContainText('1858年');
      await expect(page.locator('#scene')).toHaveValue('1854-treaty');
    });

    test('the inspector and the two petitioners have distinct roles without invented ties', crossBrowser, async ({ page }) => {
      const query = page.locator('#query');
      const detail = page.locator('#detail');
      await query.fill('五代才助');
      await expect(page.locator('#results')).toBeVisible();
      await expect(page.locator('#results [data-id=godai-tomoatsu]')).toContainText('1865年');
      await expect(page.locator('#scene')).toHaveValue('1864-kinmon');
      await page.locator('#results [data-id=godai-tomoatsu]').press('Enter');
      await expect(detail.locator('h2')).toHaveText('五代才助');
      await detail.locator('[data-id=satsuma-mission-1865]').press('Enter');
      await expect(detail.locator('h2')).toHaveText('薩摩藩の英国留学生・視察員派遣');
      await expect(detail).toContainText(/留学生15人.*視察員4人/);
      await expect(detail.locator('article')).toHaveCount(0);
      await detail.getByRole('button', { name: '五代才助・現場の根拠' }).press('Enter');
      await expect(detail.locator('h2')).toContainText('視察員');

      await query.fill('江戸開城');
      await page.locator('#results [data-id=edo-castle-surrender]').press('Enter');
      for (const name of ['天璋院', '静寛院宮']) {
        await expect(detail.getByRole('button', { name: name + '（背景）を中心に' })).toBeVisible();
      }
      await expect(detail.locator('article').filter({ hasText: /天璋院|静寛院宮/ })).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  });
}
