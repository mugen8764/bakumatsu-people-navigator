const { expect, test } = require('../support/test.cjs');
const crossBrowser = { tag: '@cross-browser' };

test('cards separate search aliases, historical roles and the domain of origin', crossBrowser, async ({ page }) => {
  await page.goto('/#scene=1862-bunkyu&view=people&person=hijikata');
  for (const id of ['kondo', 'hijikata']) {
    const card = page.locator(`[data-person-card="${id}"]`);
    await expect(card).toContainText('天然理心流');
    await expect(card).not.toContainText(/新選組|大久保大和/);
  }
  await page.locator('#globalSearch').fill('大久保大和');
  await expect(page.locator('#searchResults')).toContainText('近藤勇');
  await page.keyboard.press('Escape');
  await page.locator('#sceneSelect').selectOption('7');
  await expect(page.locator('[data-person-card="hijikata"] .role')).toContainText('新選組副長');

  await page.goto('/#scene=1865-choshu&view=people&person=ryoma&faction=土佐藩');
  await page.locator('[data-person-filter="土佐藩"]').click();
  for (const id of ['ryoma', 'nakaoka']) {
    await expect(page.locator(`[data-person-card="${id}"]`)).toContainText('出身藩：土佐藩');
  }
  await expect(page.locator('#personDetail .detail-head')).toContainText('出身藩：土佐藩');
  await expect(page.locator('.turning-side dt', { hasText: '出身藩' })).toHaveCount(2);
  // The next scene has a Tosa faction panel in addition to the person filter.
  await page.locator('#nextScene').click();
  await page.locator('#tab-factions').click();
  await expect(page.locator('[data-faction-member="ryoma"]')).toHaveText('坂本龍馬（出身）');
});

test('explicit history selection takes priority over the person outside the current period', crossBrowser, async ({ page }) => {
  await page.goto('/#scene=1858-ansei&view=people&person=harris');
  await page.locator('#nextScene').click();
  await page.getByRole('button', { name: /1858年 井伊直弼/ }).click();
  await expect(page.locator('#personDetail .detail-title')).toHaveText('井伊直弼');
  await expect(page).toHaveURL(/person=ii/);
  await page.goto('/#scene=1868-toba&view=people&person=enomoto');
  const history = page.locator('#personDetail .history-list');
  await expect(history.getByRole('button', { name: /1868年「王政復古と鳥羽・伏見」/ })).toBeVisible();
  await history.getByRole('button', { name: /1868年「江戸開城」/ }).click();
  await expect(page).toHaveURL(/scene=1868-edo.*person=enomoto/);
});

test('faction follows the person and cross-period faction links show the destination', crossBrowser, async ({ page }) => {
  await page.goto('/#scene=1867-taisei&view=people&person=yoshinobu&faction=幕府');
  await page.locator('#nextScene').click();
  await page.locator('#tab-factions').click();
  await expect(page.locator('#factionDetail .detail-title')).toHaveText('旧幕府勢力');
  expect(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('faction')).toBe('旧幕府勢力');
  await page.goto('/#scene=1868-edo&view=factions&person=saigo&faction=新政府');
  const link = page.locator('[data-other-faction="土佐藩"]');
  await expect(link).toHaveText('土佐藩（1868年「奥羽越列藩同盟と会津戦争」へ）');
  await link.click();
  await expect(page).toHaveURL(/scene=1868-tohoku/);
  await expect(page.locator('#factionDetail .detail-title')).toHaveText('土佐藩');
});

test('a deliberately selected faction stays selected when its representative changes', crossBrowser, async ({ page }) => {
  await page.goto('/#scene=1854-treaty&view=factions&person=abe&faction=幕府');
  await page.locator('[data-faction-card="幕府"]').click();
  await page.locator('#nextScene').click();
  await expect(page.locator('#factionDetail .detail-title')).toHaveText('幕府');

  await page.goto('/#scene=1863-joi&view=people&person=yoshinobu');
  await page.locator('[data-person-card="yoshinobu"]').click();
  await page.locator('#nextScene').click();
  await page.locator('#sceneSelect').selectOption('11');
  await page.locator('#tab-factions').click();
  await expect(page.locator('#factionDetail .detail-title')).toHaveText('幕府');
});
