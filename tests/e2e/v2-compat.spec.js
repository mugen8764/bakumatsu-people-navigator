const { expect, test } = require('../support/test.cjs');

// Bookmarks and their resolved v1 state at 6dcbb57. Do not derive expectations
// from the current router or from the user's last visit.
const map = { scene: '1864-kinmon', view: 'map', person: 'katamori', preferred: 'abe', faction: '会津藩', place: 'kyoto', guide: 'shinsengumi' };
const incident = { scene: '1864-kinmon', view: 'events', person: 'katamori', faction: '会津藩', place: 'kyoto', event: 'ikedaya', guide: 'shinsengumi' };
const sources = { ...incident, view: 'sources' };
const bookmarks = [
  { scene: '1868-toba', view: 'people', person: 'yoshinobu', preferred: 'ryoma', faction: '旧幕府勢力' },
  { scene: '1863-aug18', view: 'factions', person: 'saigo', faction: '薩摩藩' },
  { scene: '1864-kinmon', view: 'relations', person: 'kido', faction: '長州藩' },
  map,
  { scene: '1864-kinmon', view: 'events', event: 'ikedaya' },
  sources
];

async function expectRoute(page, route) {
  await expect(page.locator(`#view-${route.view}`)).toBeVisible();
  await expect(page.locator('#readingGuideSelect')).toHaveValue(route.guide || 'bakumatsu');
  expect(Object.fromEntries(new URLSearchParams(new URL(page.url()).hash.slice(1)))).toEqual(route);
  expect(await page.evaluate(() => ({ ...localStorage }))).toMatchObject({
    'bm.scene': route.scene, 'bm.view': route.view, 'bm.person': route.person,
    'bm.preferredPerson': route.preferred || route.person, 'bm.faction': route.faction,
    'bm.place': route.place || '', 'bm.event': route.event || ''
  });
  if (route.view === 'people') {
    await expect(page.locator('#personDetail .detail-title')).toHaveText('徳川慶喜');
    await expect(page.locator('#selectionStatus')).toContainText('坂本龍馬');
  } else if (route.view === 'factions') {
    await expect(page.locator('#factionDetail .detail-title')).toHaveText('薩摩藩');
  } else if (route.view === 'relations') {
    await expect(page.locator('#relationGraph .selected .node-label')).toHaveText('桂小五郎');
  } else if (route.view === 'map') {
    await expect(page.locator('[data-map-place="kyoto"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#selectionStatus')).toContainText('阿部正弘');
  } else if (route.view === 'events') {
    await expect(page.locator('#eventDetailTitle')).toHaveText('池田屋事件');
  } else if (route.view === 'sources') {
    await expect(page.locator('#sourceCatalog .source').first()).toBeVisible();
  }
}

for (const bookmark of bookmarks) {
  test(`v1 bookmark without storage: ${bookmark.view}`, async ({ page }) => {
    await page.goto('/#' + new URLSearchParams(bookmark));
    // A shared incident without a person selects its first participant.
    await expectRoute(page, bookmark.view === 'events' ? { ...bookmark, person: 'kondo', faction: '幕府' } : bookmark);
  });
}

test('v1 stored visit restores the map and incident but the guide belongs to the URL', async ({ page }) => {
  await page.addInitScript(() => Object.assign(localStorage, {
    'bm.scene': '1864-kinmon', 'bm.view': 'map', 'bm.person': 'katamori',
    'bm.preferredPerson': 'abe', 'bm.faction': '会津藩', 'bm.place': 'kyoto', 'bm.event': 'ikedaya'
  }));
  await page.goto('/');
  const { guide, ...stored } = map;
  await expectRoute(page, { ...stored, event: 'ikedaya' });
  await page.locator('#tab-events').click();
  await expect(page.locator('#eventDetailTitle')).toHaveText('池田屋事件');
  const shared = bookmarks.find(route => route.view === 'relations');
  // A different pathname forces a fresh load with the conflicting saved visit.
  await page.goto('/index.html#' + new URLSearchParams(shared));
  await expectRoute(page, shared);
});

test('A6: map, guide, incident and sources survive back and forward', { tag: '@cross-browser' }, async ({ page }) => {
  await page.goto('/#' + new URLSearchParams(map));
  await expectRoute(page, map);
  await page.locator('#readingGuide > summary').click();
  await page.locator('[data-guide-id="ikedaya"]').click();
  await expectRoute(page, incident);
  await page.locator('#tab-sources').click();
  await expectRoute(page, sources);
  await page.goBack();
  await expectRoute(page, incident);
  await page.goBack();
  await expectRoute(page, map);
  await page.goForward();
  await expectRoute(page, incident);
  await page.goForward();
  await expectRoute(page, sources);
});

test('A2: scenes within a year keep distinct links and history', async ({ page }) => {
  async function expectScene([id, title]) {
    const params = new URLSearchParams(new URL(page.url()).hash.slice(1));
    expect(params.get('scene')).toBe(id);
    expect(params.get('person')).toBe('kido');
    await expect(page.locator('#sceneTitle')).toHaveText(title);
  }
  for (const scenes of [
    [['1863-joi', '攘夷実行と薩英戦争'], ['1863-aug18', '八月十八日の政変']],
    [['1866-satcho', '薩長同盟'], ['1866-expedition', '第二次長州征討の失敗']],
    [['1868-toba', '王政復古と鳥羽・伏見'], ['1868-edo', '江戸開城'], ['1868-tohoku', '奥羽越列藩同盟と会津戦争']]
  ]) {
    await page.goto(`/#scene=${scenes[0][0]}&view=people&person=kido`);
    await expectScene(scenes[0]);
    for (const scene of scenes.slice(1)) {
      await page.locator('#nextScene').click();
      await expectScene(scene);
    }
    for (const scene of scenes.slice(0, -1).reverse()) {
      await page.goBack();
      await expectScene(scene);
    }
  }
});
