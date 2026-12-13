const { expect, test } = require('../support/test.cjs');
const crossBrowser = { tag: '@cross-browser' };

test('overlapping markers select the clicked place, including its offset person symbol', crossBrowser, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const [scene, person, place] of [['1868-toba', 'hijikata', 'kyoto'], ['1862-bunkyu', 'saigo', 'edo']]) {
    await page.goto(`/#scene=${scene}&view=map&person=${person}`);
    const marker = page.locator(`[data-map-place="${place}"] circle`);
    const y = await marker.getAttribute('cy');
    for (const target of [marker, page.locator(`#mapPersonLayer circle[cy="${y}"]`)]) {
      await page.locator('#historyMap').evaluate(svg => svg.scrollIntoView({ block: 'center' }));
      const box = await target.boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await expect(page.locator(`[data-map-place-card="${place}"]`)).toHaveClass(/selected/);
      await expect(page).toHaveURL(new RegExp(`place=${place}\\b`));
      await page.locator('#resetMapView').click();
    }
  }
});

test('zoomed map skips off-screen markers and labels until the national view is restored', crossBrowser, async ({ page }) => {
  await page.goto('/#scene=1869-hakodate&view=map&person=hijikata&place=hakodate');
  const edo = page.locator('[data-map-place="edo"]');
  const label = page.locator('[data-map-label-trigger="edo"]');
  await expect(edo).toBeHidden();
  await expect(label).toBeHidden();
  await page.locator('#tab-map').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-map-place="aizu"]')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-map-place="hakodate"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/place=hakodate/);
  await page.locator('#resetMapView').click();
  await expect(label).toBeVisible();
  await page.locator('#tab-map').focus();
  await page.keyboard.press('Tab');
  await expect(edo).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/place=edo/);
});

test.describe('narrow screen detail links', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 720 } });
  for (const colorScheme of ['light', 'dark']) {
    test(`timeline, map and person destinations stay in view (${colorScheme})`, crossBrowser, async ({ page }) => {
      const checkDestination = async selector => {
        const target = page.locator(selector);
        await expect(target).toBeFocused();
        await expect(target).toBeInViewport({ ratio: 0.95 });
        const tabs = await page.locator('.tabs-shell').boundingBox();
        expect((await target.boundingBox()).y).toBeGreaterThanOrEqual(tabs.y + tabs.height - 1);
      };
      await page.emulateMedia({ colorScheme });
      await page.goto('/#scene=1853-blackships&view=events&person=abe');
      await page.locator('#eventToMap').tap();
      await checkDestination('#historyMap');
      await page.locator('[data-map-person="abe"]').first().tap();
      await checkDestination('#personBackToList');
      await expect(page.locator('#personDetail .detail-title')).toBeInViewport();
      await page.locator('#personToMap').tap();
      await checkDestination('#historyMap');
      await page.locator('#tab-events').tap();
      await page.locator('[data-timeline-scene="1"]').tap();
      await checkDestination('#eventDetailTitle');
      await expect(page.locator('#eventDetailTitle')).toHaveText(/日米和親条約/);
    });
  }
});
