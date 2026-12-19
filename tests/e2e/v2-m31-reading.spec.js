const { expect, test } = require('../support/test.cjs');

const crossBrowser = { tag: '@cross-browser' };

for (const [width, height, colorScheme] of [[1280, 900, 'light'], [320, 640, 'dark']]) {
  test.describe(`Incident reading at ${width}px`, () => {
    test.use({ viewport: { width, height }, colorScheme, contextOptions: { reducedMotion: 'reduce' } });
    test.beforeEach(async ({ page }) => {
      await page.goto('/preview.html');
      await expect(page.locator('#limit')).toHaveValue('1864-kinmon');
    });

    test('the treaty path dates each step and hides later events until allowed', crossBrowser, async ({ page }) => {
      const limit = page.locator('#limit');
      const detail = page.locator('#detail');
      const path = detail.locator('.incident-path');
      await limit.selectOption('1854-treaty');
      await page.locator('#query').fill('日米和親条約');
      await page.locator('#results [data-id=friendship-treaty-1854]').click();
      await expect(detail).toContainText('下田・箱館での補給');
      await expect(detail).not.toContainText(/ハリス|185[678]年|自由貿易/);
      await expect(path.locator('button[data-id]')).toHaveCount(0);

      await limit.selectOption('1858-ansei');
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
      await expect(mission).toHaveCount(0);
      await page.locator('#limit').selectOption('1865-choshu');
      await expect(mission).toContainText('1865年');
      await mission.click();
      await expect(detail).toContainText(/五代才助の提案.*留学生15人と視察員4人/s);
      await expect(detail.locator('.incident-path [aria-current=step]')).toContainText('1865年');
    });

    test('the 1865 founding stays separate from procurement across views and limit changes', crossBrowser, async ({ page }) => {
      const limit = page.locator('#limit');
      const detail = page.locator('#detail');
      const stage = page.locator('#stage');
      const later = /1866年|調達|小銃|グラバー|長次郎|ユニオン号/;
      await limit.selectOption('1865-choshu');
      await page.locator('#query').fill('亀山社中');
      const result = page.locator('#results [data-id=kameyama-shachu-procurement]');
      await expect(result).toContainText(/亀山社中の結成.*1865年/s);
      await expect(result).not.toContainText(later);
      await result.click();
      await expect(detail.locator('h2')).toHaveText('亀山社中の結成');
      await expect(detail).toContainText('薩摩藩や長崎の豪商の支援を受け、長崎で亀山社中を結成した。');
      await expect(page.locator('#network .node')).toHaveText([/坂本龍馬/]);
      await expect(stage).not.toContainText(later);
      await page.locator('#listTab').click();
      await expect(page.locator('#list .entry')).toHaveText([/坂本龍馬.*1865年/s]);
      await expect(stage).not.toContainText(later);
      await page.locator('#list .edge').press('Enter');
      await expect(detail).toContainText('亀山社中を結成');
      await expect(stage).not.toContainText(later);

      await limit.selectOption('1866-satcho');
      await expect(detail.locator('h2')).toHaveText('亀山社中と武器・船の調達');
      await expect(detail).toContainText('近藤長次郎は長州藩のために');
      await expect(page.locator('#list')).toContainText('1866年');
      await limit.selectOption('1865-choshu');
      await expect(detail.locator('h2')).toHaveText('亀山社中の結成');
      await expect(stage).not.toContainText(later);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  });
}
