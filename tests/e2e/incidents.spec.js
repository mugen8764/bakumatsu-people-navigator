const { expect, test } = require('../support/test.cjs');
const { catalog } = require('../support/catalog.cjs');
const AxeBuilder = require('@axe-core/playwright').default;
const crossBrowser = { tag: '@cross-browser' };

test('opening the Satsuma-Choshu agreement keeps the person, faction and URL in context', async ({ page }) => {
  await page.goto('/#scene=1853-blackships&view=people&person=abe&faction=幕府');
  await page.locator('#globalSearch').fill('薩長');
  await page.locator('.search-result strong', { hasText: /^薩長盟約$/ }).click();
  await expect(page.locator('#eventDetailTitle')).toHaveText('薩長盟約');
  await page.locator('.tab[data-view="people"]').click();
  await expect(page.locator('#personDetail .detail-title')).toHaveText('小松帯刀');
  await page.locator('.tab[data-view="factions"]').click();
  await expect(page.locator('#factionDetail .detail-title')).toHaveText('薩摩藩');
  await page.reload();
  await expect(page.locator('#factionDetail .detail-title')).toHaveText('薩摩藩');
  const params = new URLSearchParams(new URL(page.url()).hash.slice(1));
  expect([params.get('scene'), params.get('person'), params.get('faction'), params.get('event')])
    .toEqual(['1866-satcho', 'komatsu', '薩摩藩', 'satcho-agreement']);

  await page.locator('[data-faction-card="長州藩"]').click();
  await expect(page.locator('#factionDetail .detail-title')).toHaveText('長州藩');
  await page.locator('.tab[data-view="people"]').click();
  await page.locator('[data-person-card="kido"]').click();
  await page.locator('#globalSearch').fill('薩長');
  await page.locator('.search-result strong', { hasText: /^薩長盟約$/ }).click();
  await expect(page).toHaveURL(/person=kido/);
  await page.locator('.tab[data-view="people"]').click();
  await expect(page.locator('#personDetail .detail-title')).toHaveText('木戸準一郎');
});

for (const width of [320, 390, 1280]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`Paris dispatch keeps Yoshinobu offsite at ${width}px ${colorScheme}`, crossBrowser, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto('/#event=paris-exposition-1867');
      const card = page.locator('.decision [data-event-person="yoshinobu"]');
      await expect(card).toContainText('自身の名代として弟昭武をパリ万国博覧会へ派遣した。現地参加者ではない。');
      await expect(card).toContainText('出典校正中');
      await expect(card).not.toContainText('配慮を求めた');
      await expect(page.locator('.onsite [data-event-person="yoshinobu"]')).toHaveCount(0);
      await page.locator('[data-incident-section="incidentSourcesTitle"]').click();
      const sources = page.locator('.source-disclosure section').filter({ has: page.getByRole('heading', { name: '徳川慶喜：弟を名代として派遣' }) });
      await expect(sources.locator('a')).toHaveCount(2);
      await expect(sources.locator('a').last()).toHaveAttribute('href', 'https://www.city.matsudo.chiba.jp/tojo/rekishikan_shoukai/rekishi/nenpyou/1837-1869.html');
      await expect(sources).toContainText('慶応3年昭武欄1月11日・3月24日');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(audit.violations).toEqual([]);
      await card.focus();
      await card.press('Enter');
      await expect(page.locator('.person-incident')).toContainText('現地参加者ではない');
      await page.reload();
      await expect(page.locator('.person-incident')).toContainText('現地参加者ではない');
    });
  }
}

for (const colorScheme of ['light', 'dark']) {
  test(`first expedition connects the Choshu sequence at 320px in ${colorScheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.emulateMedia({ colorScheme });
    await page.goto('/#event=kinmon-conflict');
    await page.locator('#sceneIncidentsToggle').click();
    await page.locator('[data-scene-incident="first-choshu-expedition"]').click();
    await expect(page.locator('#eventDetailTitle')).toHaveText('第一次長州征討');
    await expect(page.locator('.incident-lead')).toContainText('戦闘に至らず撤兵');
    await expect(page.locator('.onsite [data-event-person]')).toHaveCount(0);
    await expect(page.locator('.decision [data-event-person="saigo"]')).toContainText('参謀');
    await expect(page.locator('.context [data-event-person="takasugi"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('[data-event-person="saigo"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.person-incident')).toContainText('第一次長州征討での役割');
    await page.locator('.person-incident [data-open-event]').click();
    await page.locator('#eventToMap').click();
    await expect(page.locator('#mapTitle')).toContainText('第一次長州征討');
    await page.locator('[data-map-place-card="hagi"] [data-map-event="first-choshu-expedition"]').click();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
    await page.locator('[data-open-overview]').click();
    await page.locator('#nextScene').click();
    await expect(page.locator('#eventDetailTitle')).toHaveText('長州藩政の転換');
    await page.locator('#nextScene').click();
    await page.locator('#nextScene').click();
    await page.locator('[data-scene-incident="second-choshu-war"]').click();
    await expect(page.locator('#eventDetailTitle')).toHaveText('第二次長州征討・四境戦争');
  });

  test(`Katsunuma roles and caveats remain readable at 320px in ${colorScheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.emulateMedia({ colorScheme });
    await page.goto('/#event=koshu-katsunuma');
    await expect(page.locator('#eventDetailTitle')).toHaveText('甲州勝沼の戦い');
    await expect(page.locator('.decision [data-event-person="itakagi"]')).toContainText('東山道征討軍参謀');
    await expect(page.locator('.onsite [data-event-person="saito"]')).toContainText('山口二郎');
    await expect(page.locator('.context [data-event-person="hijikata"]')).toContainText('当日の戦場配置');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('[data-event-person="saito"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.person-incident')).toContainText('具体的な配置');
    await page.locator('.person-incident [data-open-event]').click();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
  });
}

test('desktop incident cards use the main width and keep commands apart from the scene overview', crossBrowser, async ({ page }) => {
  for (const width of [1280, 1920]) {
    for (const colorScheme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto('/#scene=1864-kinmon&view=people&person=kondo');
      await page.locator('[data-scene-incident="ikedaya"]').click();
      const overview = await page.locator('.top').boundingBox();
      const detail = await page.locator('#eventDetail').boundingBox();
      expect(Math.abs(detail.x - overview.x), `${width}px ${colorScheme}: left edge`).toBeLessThan(1);
      expect(Math.abs(detail.width - overview.width), `${width}px ${colorScheme}: width`).toBeLessThan(1);
      const kondo = await page.locator('[data-event-person="kondo"]').boundingBox();
      const okita = await page.locator('[data-event-person="okita"]').boundingBox();
      expect(Math.abs(kondo.y - okita.y)).toBeLessThan(2);
      await page.locator('[data-open-overview]').click();
      await expect(page.locator('#causalTimeline')).toBeVisible();
    }
  }
});

test('incident search, people, map, reload and history retain the event context', crossBrowser, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('/');
  await page.locator('#globalSearch').fill('池田屋');
  await page.locator('.search-result strong', { hasText: /^池田屋事件$/ }).click();
  await expect(page.locator('#eventDetailTitle')).toHaveText('池田屋事件');
  await expect(page.locator('#eventDetailTitle')).toBeFocused();
  await expect(page.locator('.onsite [data-event-person]')).toHaveCount(catalog.incidents.ikedaya.participants.filter(p => p.involvement === 'onsite').length);
  await expect(page.locator('.context [data-event-person="katamori"]')).toBeVisible();
  await page.locator('[data-event-person="okita"]').click();
  await expect(page.locator('#personDetail .detail-title')).toHaveText('沖田総司');
  await expect(page.locator('.person-incident')).toContainText('近藤隊として突入');
  await expect(page).toHaveURL(/event=ikedaya/);
  await page.reload();
  await expect(page.locator('.person-incident')).toContainText('池田屋事件での役割');
  await page.locator('.person-incident [data-open-event]').click();
  await expect(page.locator('#eventDetailTitle')).toBeFocused();
  await page.locator('#eventToMap').click();
  await expect(page.locator('#mapTitle')).toContainText('池田屋事件');
  await page.locator('[data-map-event="ikedaya"]').click();
  await expect(page.locator('#eventDetailTitle')).toHaveText('池田屋事件');
  await page.locator('[data-open-overview]').click();
  await expect(page).not.toHaveURL(/event=/);
  await page.goBack();
  await expect(page.locator('#eventDetailTitle')).toHaveText('池田屋事件');
  await page.locator('#nextScene').click();
  await expect(page).not.toHaveURL(/event=/);
  await expect(page.locator('.incident-roles')).toHaveCount(0);
});

for (const colorScheme of ['light', 'dark']) {
  test(`incident layout and WCAG checks at 320px in ${colorScheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.emulateMedia({ colorScheme });
    await page.goto('/#event=ikedaya');
    await expect(page.locator('#eventDetailTitle')).toHaveText('池田屋事件');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('[data-event-person="nagakura"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.person-incident')).toBeVisible();
    await page.locator('.person-incident [data-open-event]').click();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
  });
}

test('portrait attribution and failed image fallback preserve navigation', crossBrowser, async ({ page }) => {
  await page.route('**/assets/portraits/*', route => route.abort());
  await page.goto('/#event=ikedaya');
  const card = page.locator('[data-event-person="kondo"]');
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator('img')).toBeHidden();
  await expect(card).toContainText('近藤勇');
  await card.click();
  await expect(page.locator('#personDetail')).toContainText('撮影時期未確認');
  await page.locator('#personDetail .portrait-credit summary').click();
  await expect(page.locator('#personDetail .portrait-credit')).toContainText('国立国会図書館');
  await expect(page.locator('#personDetail .portrait-credit a')).toHaveCount(2);
});
