const { expect, test } = require('../support/test.cjs');
const { incidents, sources } = require('../../data.json');

const crossBrowser = { tag: '@cross-browser' };
const audience = incidents['harris-audience-1857'];

async function findPerson(page, term, name) {
  const query = page.locator('#query');
  await query.fill(term);
  const first = page.locator('#results button').first();
  await expect(first).toHaveAttribute('data-go', 'person');
  await expect(first.locator('b')).toHaveText(name);
  await query.press('Enter');
  await expect(page.locator('#detail h2')).toHaveText(name);
}

async function checkEvidence(panel, evidence) {
  await panel.locator('.evidence summary').press('Enter');
  const links = panel.locator('.evidence a:visible');
  await expect(links).toHaveCount(evidence.sourceIds.length);
  expect(await links.evaluateAll(items => items.map(a => a.getAttribute('href'))))
    .toEqual(evidence.sourceIds.map(id => sources[id].url));
}

async function checkIesada(detail) {
  await expect(detail.locator('h2')).toHaveText('徳川家定');
  const origin = detail.locator('.origin');
  await expect(origin).toContainText(/ハリスの将軍謁見.*1857年12月7日.*第13代将軍/s);
  await expect(origin).not.toContainText(/死去|継嗣/);
  await checkEvidence(origin, audience.participants.find(p => p.personId === 'iesada').evidence);
}

for (const [width, height, colorScheme] of [[1280, 900, 'light'], [320, 640, 'dark']]) {
  test.describe(`M3.1 atlas at ${width}px in ${colorScheme}`, () => {
    test.use({ viewport: { width, height }, colorScheme, contextOptions: { reducedMotion: 'reduce' } });

    test.beforeEach(async ({ page }) => {
      await page.goto('/preview.html');
      await expect(page.locator('#scene')).toHaveValue('1864-kinmon');
    });

    test('a contemporary event stays in the guide without becoming a turning point for Choshu', crossBrowser, async ({ page }) => {
      const detail = page.locator('#detail');
      const limit = page.locator('#limit');
      await limit.selectOption('1865-choshu');
      await page.locator('#scene').selectOption('1865-choshu');
      await expect(detail.locator('h2')).toHaveText('薩摩藩');
      await expect(detail).toContainText(/転換点.*薩英戦争/s);
      await expect(detail.locator('[data-id=satsuma-mission-1865]')).toBeVisible();

      await page.locator('#network [data-id=choshu]').click();
      await page.locator('#filter').selectOption('incident');
      for (const upper of ['1865-choshu', '1869-hakodate']) {
        await limit.selectOption(upper);
        await expect(page.locator('#scene')).toHaveValue('1865-choshu');
        await expect(detail.locator('h2')).toHaveText('長州藩');
        await expect(page.locator('.event-guide [data-id=satsuma-mission-1865]')).toBeVisible();
        await expect(detail).not.toContainText(/薩英戦争|英国留学生|土佐勤王党の弾圧/);
      }
    });

    test('search by a familiar name or reading opens the person under their name at the selected scene', crossBrowser, async ({ page }) => {
      const limit = page.locator('#limit');
      await page.locator('#query').fill('五代友厚');
      await expect(page.locator('#results button')).toHaveCount(0);
      await limit.selectOption('1865-choshu');
      for (const term of ['五代友厚', 'ごだい']) {
        await findPerson(page, term, '五代才助');
        await expect(page.locator('#scene')).toHaveValue('1865-choshu');
      }
      await limit.selectOption('1868-edo');
      await page.locator('#query').fill('江戸開城');
      await page.locator('#results [data-id=edo-castle-surrender]').click();
      await findPerson(page, '和宮', '静寛院宮');
      await expect(page.locator('#scene')).toHaveValue('1868-edo');
    });

    test('both paths from Harris to Iesada preserve the audience and distinguish its sources', crossBrowser, async ({ page }) => {
      const detail = page.locator('#detail');
      await page.locator('#limit').selectOption('1858-ansei');
      await findPerson(page, 'タウンゼント・ハリス', 'ハリス');
      await page.locator('#listTab').click();
      const row = page.locator('#list .entry').filter({ has: page.locator('[data-id=iesada]') });
      await expect(row).toContainText('1857年12月7日');
      await row.locator('[data-id=iesada]').click();
      await checkIesada(detail);
      await page.goBack();
      await expect(page.locator('#list h2')).toHaveText('ハリスの関係');
      await expect(detail.locator('.origin')).toHaveCount(0);

      await row.locator('.edge').press('Enter');
      await expect(detail).toContainText('将軍に謁見');
      await expect(detail).toContainText('1857年12月7日');
      await checkEvidence(detail, audience.relations.find(r => r.id === 'audience-harris-iesada').evidence);
      await detail.getByRole('button', { name: '徳川家定を中心に' }).press('Enter');
      await checkIesada(detail);
      await page.locator('#limit').selectOption('1854-treaty');
      await expect(detail.locator('.origin')).toHaveCount(0);
      await expect(page.locator('#stage')).not.toContainText(/ハリス|将軍謁見/);
    });
  });
}
