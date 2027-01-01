const { expect, test } = require('../support/test.cjs');
const { factions: groupIds } = require('../../schema/v2/id-mappings.json');
const data = require('../../data.json');
const cross = { tag: '@cross-browser' };
const preview = '/preview.html';

test('each public detail begins with its own short introduction, dated name and evidence', async ({ page }) => {
  await page.goto(preview);
  await expect(page.locator('#center')).toBeVisible();
  const { seen, failures } = await page.evaluate(ids => {
    const data = structuredClone(window.BM_DATA);
    const marker = '未公開の編集メモ';
    for (const p of data.people) {
      p.evidence.note = marker;
      for (const s of Object.values(p.statuses)) s.stance = s.importance = marker;
    }
    for (const i of Object.values(data.incidents)) {
      i.evidence.note = marker;
      for (const p of i.participants) p.summary = marker;
      for (const r of i.relations) r.description = marker;
    }
    const reading = window.BM_READING.createReading(data, ids);
    const model = window.BM_ATLAS_MODEL.createAtlasModel(reading, ids);
    const renderer = window.BM_ATLAS_RENDERER.createRenderer(data, model);
    const template = document.createElement('template');
    const seen = new Set();
    const failures = [];
    for (const scene of data.scenes) {
      const { people, factions, incidents } = reading.extract({ sceneId: scene.id });
      const items = [
        ...people.map(p => ['person', p.id, p.display, data.people.find(raw => raw.id === p.id)]),
        ...factions.map(f => [f.kind, f.id, f.name, data.factions[f.name]]),
        ...incidents.map(i => ['incident', i.id, i.title, data.incidents[i.id]]),
        ['event', scene.event, scene.title, scene.id === '1866-satcho' ? data.events[scene.event] : scene]
      ];
      for (const [kind, id, title, raw] of items) {
        const state = { kind, id, sceneId: scene.id, view: 'graph', filter: 'all', mode: 'current', page: 0, edge: -1 };
        const view = model.resolve(state);
        template.innerHTML = renderer.render(state, view, 4);
        const detail = template.content.querySelector('#detail');
        const introduction = detail.querySelector('.banner + .detail-body > .intro:first-child')?.textContent || '';
        const description = raw.oneLine || raw.summary || raw.description;
        const ev = detail.querySelector('.detail-body > details.evidence');
        const urls = [...ev.querySelectorAll(':scope > ul > li > a')].map(a => a.href);
        const expected = raw.evidence.sourceIds.map(key => new URL(data.sources[key].url).href);
        const status = { verified: '出典確認済み', disputed: '諸説あり', needs_review: '出典校正中' }[raw.evidence.reviewStatus];
        const name = detail.querySelector('h2')?.textContent;
        const sentences = introduction.split('。').filter(Boolean);
        const repeated = [...detail.querySelectorAll('.detail-body > p:not(.intro)')]
          .some(p => p.textContent.replace(/。$/, '') === introduction.replace(/。$/, ''));
        if (name !== title || !introduction || sentences.length > 2 || repeated ||
            !description.startsWith(introduction.replace(/（\d{4}(〜\d{4})?年）/g, '').replace(/。$/, '')) ||
            !ev.textContent.includes(status) || JSON.stringify(urls) !== JSON.stringify(expected) ||
            detail.textContent.includes(marker) || /undefined|null/.test(detail.textContent)) {
          failures.push({ kind, id, sceneId: scene.id, name, introduction, status, urls });
        }
        seen.add(kind + ':' + id);
      }
    }
    return { seen: [...seen].sort(), failures };
  }, groupIds);
  expect(failures).toEqual([]);
  expect(seen).toEqual([
    ...data.people.map(p => 'person:' + p.id),
    ...Object.entries(data.factions).map(([name, g]) => (g.kind || 'faction') + ':' + groupIds[name]),
    ...Object.keys(data.incidents).map(id => 'incident:' + id),
    ...data.scenes.map(s => 'event:' + s.event)
  ].sort());
});

test('a legacy limit does not move the chart, suppress later results or write v1 preferences', cross, async ({ page }) => {
  const saved = { 'bm.scene': '1863-joi', 'bm.view': 'map', 'bm.person': 'kido', 'bm.faction': '長州藩', 'bm.place': 'hagi' };
  await page.addInitScript(values => Object.assign(localStorage, values), saved);
  await page.goto(preview + '#scene=1864-kinmon&view=graph&faction=satsuma&limit=1853-blackships&mode=current');
  const scene = page.locator('#scene');
  const query = page.locator('#query');
  await expect(page.locator('#center')).toContainText('薩摩藩');
  await expect(page.locator('#network')).toContainText('敵対');
  await expect(page.locator('#detail .intro')).toHaveText('島津家の藩。公武合体による幕政改革を進めた。');
  const before = page.url();
  expect(before).not.toContain('limit');
  await query.fill('薩長盟約');
  await expect(page.locator('#results button').first()).toContainText(/薩長盟約.*1866年/s);
  await expect(page).toHaveURL(before);
  await expect(scene).toHaveValue('1864-kinmon');
  await query.press('Enter');
  await expect(scene).toHaveValue('1866-satcho');
  await expect(page.locator('#detail .intro')).toContainText(/西郷吉之助.*木戸準一郎/);
  await page.goBack();
  await expect(page).toHaveURL(before);
  await scene.selectOption('1865-choshu');
  await expect(page.locator('#network')).toContainText('接近');
  await expect(page.locator('#network')).not.toContainText('提携');
  await scene.selectOption('1866-satcho');
  await expect(page.locator('#network')).toContainText('接近・提携');
  await expect(page.locator('#network')).not.toContainText('敵対');
  expect(await page.evaluate(() => ({ ...localStorage }))).toEqual(saved);
});

test('unknown values leave valid parts of the URL and incident context is checked', cross, async ({ page }) => {
  await page.goto(preview + '#scene=1864-kinmon&view=list&person=kido&via=ikedaya&limit=unknown&mode=invalid&filter=invalid');
  await expect(page.locator('#list')).toBeVisible();
  await expect(page.locator('#detail h2')).toHaveText('桂小五郎');
  await expect(page.locator('.origin')).toHaveCount(0);
  await expect(page.locator('#mode')).toHaveValue('current');
  await expect(page.locator('#filter')).toHaveValue('all');
  await page.goto(preview + '#scene=undefined&person=godai-tomoatsu&view=graph');
  await expect(page.locator('#scene')).toHaveValue('1865-choshu');
  await expect(page.locator('#detail h2')).toHaveText('五代才助');
  await page.goto(preview + '#scene=1868-edo&event=constructor&view=map&place=__proto__&limit=1864-kinmon');
  await expect(page.locator('#mapTitle')).toHaveText('江戸開城');
  await expect(page.locator('#resetMap')).toBeHidden();
  await expect(page.locator('#play')).toHaveText('再生');
});

test('a career reference is dated separately from the period office', async ({ page }) => {
  await page.goto(preview + '#scene=1864-kinmon&person=saigo');
  const detail = page.locator('#detail');
  await expect(detail.locator('h2')).toHaveText('西郷吉之助');
  await expect(detail.locator('.intro')).toContainText('薩長提携（1866年）と戊辰戦争（1868〜1869年）');
  await expect(detail.locator('.detail-body > p:not(.intro)')).not.toContainText(['戊辰戦争']);
  const source = detail.locator('.detail-body > .evidence').first();
  await source.locator(':scope > summary').click();
  const dates = source.locator('.evidence').first();
  await dates.locator('summary').click();
  await expect(dates.locator('a').first()).toHaveAttribute('href', data.sources[data.incidents['satcho-agreement'].evidence.sourceIds[0]].url);
});
