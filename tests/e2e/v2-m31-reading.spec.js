const { expect, test } = require('../support/test.cjs');

const crossBrowser = { tag: '@cross-browser' };

for (const [width, height, colorScheme] of [[1280, 900, 'light'], [320, 640, 'dark']]) {
  test.describe(`Incident reading at ${width}px`, () => {
    test.use({ viewport: { width, height }, colorScheme, contextOptions: { reducedMotion: 'reduce' } });
    test.beforeEach(async ({ page }) => {
      await page.goto('/preview.html');
      await expect(page.locator('#scene')).toHaveValue('1864-kinmon');
    });

    test('the treaty path dates each step across the full timeline', crossBrowser, async ({ page }) => {
      const detail = page.locator('#detail');
      const path = detail.locator('.incident-path');
      await page.locator('#query').fill('日米和親条約');
      await page.locator('#results [data-id=friendship-treaty-1854]').click();
      await expect(detail).toContainText('下田・箱館での補給');
      await expect(detail.locator('.intro')).toContainText('1858年の自由貿易');
      await expect(path.locator('button[data-id]')).toHaveCount(3);

      for (const [id, date] of [
        ['harris-arrival-1856', '1856年8月21日'],
        ['harris-audience-1857', '1857年12月7日'],
        ['commercial-treaty-1858', '1858年7月29日']
      ]) {
        const link = path.locator(`button[data-id="${id}"]`);
        await expect(link).toContainText(date.slice(0, 5));
        await link.press('Enter');
        await expect(path.locator('[aria-current=step]')).toContainText(date.slice(0, 5));
        await expect(page.locator('.scene-title')).toContainText(date);
        await expect(page.locator('#scene')).toHaveValue('1858-ansei');
      }
      await expect(detail).toContainText('日本側の署名者は井上清直・岩瀬忠震');
    });

    test('the Satsuma path connects the conflict to the later mission', crossBrowser, async ({ page }) => {
      await page.locator('#query').fill('薩英戦争');
      await page.locator('#results [data-id=satsuma-britain-1863]').click();
      const detail = page.locator('#detail');
      const mission = detail.locator('.incident-path button[data-id=satsuma-mission-1865]');
      await expect(detail).toContainText('英国艦隊7隻が鹿児島へ来航');
      await expect(page.locator('#scene')).toHaveValue('1863-joi');
      await expect(mission).toContainText('1865年');
      await mission.click();
      await expect(detail).toContainText(/五代才助の提案.*留学生15人と視察員4人/s);
      await expect(detail.locator('.incident-path [aria-current=step]')).toContainText('1865年');
    });

    test('the 1865–66 record keeps the dated procurement distinct from the parent date', crossBrowser, async ({ page }) => {
      const detail = page.locator('#detail');
      await page.locator('#query').fill('亀山社中');
      const result = page.locator('#results [data-id=kameyama-shachu-procurement]');
      await expect(result).toContainText(/亀山社中と武器・船の調達.*1865年.*1866年/s);
      await result.click();
      await expect(page.locator('#scene')).toHaveValue('1865-choshu');
      await expect(detail.locator('h2')).toHaveText('亀山社中と武器・船の調達');
      await expect(detail.locator('.intro')).toContainText(/1865年.*結成.*近藤長次郎は長州藩のために/);
      await expect(page.locator('#network .node')).toHaveText([/坂本龍馬/, /近藤長次郎/, /グラバー/]);
      await page.locator('#listTab').click();
      await expect(page.locator('#list')).toContainText('1866年');
      await page.locator('#list .edge').first().press('Enter');
      await expect(detail).toContainText('亀山社中を結成');
      await expect(detail).toContainText('1866年');
      await page.goBack();
      await expect(page.locator('#scene')).toHaveValue('1865-choshu');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  });
}
