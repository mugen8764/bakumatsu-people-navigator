const { expect, test } = require('../support/test.cjs');

for (const [width, height, colorScheme] of [[1280, 900, 'light'], [320, 640, 'dark']]) {
  test(`1858 keeps the treaty visible and dates the earlier Harris events at ${width}px`, { tag: '@cross-browser' }, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/#scene=1858-ansei&view=people&person=harris');
    const row = page.locator('#sceneIncidents');
    await expect(row.locator(':scope > span')).toHaveText('この時期の事件 全3件');
    const visible = row.locator('[data-scene-incident]:visible');
    const main = [/日米修好通商条約の調印/, /将軍継嗣問題/, /安政の大獄/];
    const leadup = row.getByRole('group', { name: '通商条約までの経緯' });
    if (width === 320) {
      await expect(visible).toHaveText(main);
      const toggle = row.getByRole('button', { name: '通商条約までの経緯' });
      await toggle.press('Enter');
      await expect(row.locator('#sceneIncidentsToggle')).toHaveAttribute('aria-expanded', 'true');
    }
    const earlier = [/^1856年\s*ハリスの下田着任/, /^1857年\s*ハリスの将軍謁見/];
    await expect(visible).toHaveText([...main, ...earlier]);
    await expect(leadup.getByRole('button')).toHaveText(earlier);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    await leadup.getByRole('button', { name: /下田着任/ }).click();
    await expect(page).toHaveURL(/event=harris-arrival-1856/);
    await expect(page.locator('.incident-date')).toContainText('1856年8月21日');
    await page.goBack();
    await expect(page.locator('#view-people')).toBeVisible();
    await leadup.getByRole('button', { name: /将軍謁見/ }).press('Enter');
    await expect(page.locator('#eventDetailTitle')).toBeFocused();
    await expect(page.locator('.incident-date')).toContainText('1857年12月7日');

    await page.goto('/#event=commercial-treaty-1858');
    await expect(page.locator('#eventDetailTitle')).toHaveText('日米修好通商条約の調印');
    await expect(page.locator('.incident-date')).toContainText('1858年7月29日');
  });
}
