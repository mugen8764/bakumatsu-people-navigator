const assert = require('node:assert/strict');
const test = require('node:test');
const data = require('../../data.json');
const { factions } = require('../../schema/v2/id-mappings.json');
const { createReading } = require('../../src/reading.js');
const { searchReading } = require('../../src/atlas-search.js');

const reading = createReading(data, factions);
const kinmon = '1864-kinmon';
const satcho = '1866-satcho';
const search = (query, options = {}) => searchReading(reading, query, {
  sceneId: kinmon, limitId: kinmon, ...options
});

test('A3: search uses the names and readings in the matching scene, without merging namesakes', () => {
  const people = search('川路').filter(item => item.kind === 'person');
  assert.deepEqual(people.map(item => [item.id, item.title]).sort(), [
    ['kawaji', '川路正之進'], ['kawaji-toshiakira', '川路聖謨']
  ]);
  assert.equal(search('川路正之進')[0].id, 'kawaji');
  assert.equal(search('川路聖謨')[0].id, 'kawaji-toshiakira');
  for (const name of ['桂 小五郎', 'かつら・こごろう']) {
    const found = search(name, { limitId: satcho });
    assert.deepEqual(found.map(item => [item.id, item.title, item.sceneId]), [['kido', '桂小五郎', kinmon]]);
  }
  const later = search('木戸準一郎', { limitId: satcho });
  assert.deepEqual(later.map(item => [item.id, item.title, item.sceneId]), [['kido', '桂小五郎', kinmon]]);
});

test('the full timeline finds each person by registered name and reading', () => {
  const limitId = data.scenes.at(-1).id;
  for (const { id, name, kana } of data.people) {
    for (const query of [name, kana]) {
      const found = search(query, { sceneId: limitId, limitId });
      assert.equal(found.filter(item => item.kind === 'person' && item.id === id).length, 1, query);
    }
  }
  assert.equal(search('人斬り以蔵', { limitId })[0].title, '岡田以蔵');
});

test('approved search names find the person under the name used at the selected scene', () => {
  for (const [sceneId, id, display, queries] of [
    ['1858-ansei', 'harris', 'ハリス', ['タウンゼント・ハリス', 'はりす']],
    ['1865-choshu', 'godai-tomoatsu', '五代才助', ['五代友厚', 'ごだい', '五代才助']],
    ['1868-edo', 'kazunomiya', '静寛院宮', ['和宮', '静寛院宮']]
  ]) {
    for (const query of queries) {
      const [first] = search(query, { sceneId, limitId: sceneId });
      assert.deepEqual([first.kind, first.id, first.title, first.sceneId], ['person', id, display, sceneId], query);
    }
  }
  assert.equal(search('五代友厚')[0].sceneId, '1865-choshu');
  assert.equal(search('はりす', { sceneId: '1854-treaty', limitId: '1854-treaty' })[0].sceneId, '1858-ansei');
  assert.equal(search('和宮')[0].title, '和宮');
});

test('incident suggestions always use the original date, including multi-year records', () => {
  const incidents = search('ハリス').filter(item => item.kind === 'incident');
  assert.deepEqual(incidents.map(item => item.date.slice(0, 5)), ['1856年', '1857年', '1858年']);
  assert.ok(incidents.every(item => item.sceneId === '1858-ansei'));
  const shachu = limitId => search('亀山社中', { limitId }).find(item => item.id === 'kameyama-shachu-procurement');
  assert.equal(shachu('1865-choshu').date, data.incidents['kameyama-shachu-procurement'].date);
  assert.match(shachu(satcho).date, /1866年/);
});

test('A7: all dates, name variants and offices are searchable with a stale or unknown limit', () => {
  for (const mode of ['current', 'history']) {
    assert.equal(search('薩長盟約', { limitId: satcho, mode })[0].sceneId, satcho);
    for (const query of ['薩長盟約', '木戸準一郎', 'きどたかよし', '川路利良', '学兵隊長', '人斬り以蔵']) {
      const results = search(query, { mode });
      assert.ok(results.length, query);
      assert.deepEqual(search(query, { mode, limitId: 'invalid' }), results);
      assert.ok(results.every(m => data.scenes.some(s => s.id === m.sceneId)));
    }
  }
  assert.equal(search('八月十八日の政変', { sceneId: '1863-joi', limitId: '1863-joi' })[0].sceneId, '1863-aug18');
  assert.equal(search('八月十八日の政変')[0].sceneId, '1863-aug18');
});

test('the list preserves kinds, prefers the selected scene and deduplicates within each kind', () => {
  const current = search('', { limitId: satcho });
  assert.ok(current.every(item => item.sceneId === kinmon));
  const history = search('', { limitId: satcho, mode: 'history' });
  assert.ok(history.length > current.length);
  assert.equal(new Set(history.map(item => `${item.kind}:${item.id}`)).size, history.length);
  assert.equal(history.find(item => item.id === 'kido').title, '桂小五郎');
  assert.equal(history.find(item => item.id === 'satcho-agreement').sceneId, satcho);
  assert.equal(search('薩摩藩')[0].kind, 'faction');
  assert.equal(search('医療学問')[0].kind, 'field');
  assert.equal(search('禁門の変')[0].kind, 'incident');
  const alias = search('宍戸刑馬')[0];
  assert.equal(alias.kind, 'incident');
  assert.equal(alias.id, 'shimonoseki-1864');
  assert.equal(alias.role, '宍戸刑馬');
});

test('only the projected role is searchable, never unreviewed narrative fields', () => {
  const person = { id: 'example', sceneId: kinmon, display: '人物', readings: [], role: '京都守護職', stance: '後に就任' };
  const fixture = { extract: () => ({ people: [person], factions: [], incidents: [] }), searchTerms: () => [] };
  const find = query => searchReading(fixture, query, { sceneId: kinmon, limitId: kinmon });
  assert.equal(find('守護職')[0].role, '京都守護職');
  assert.deepEqual(find('後に就任'), []);
  person.role = null;
  assert.deepEqual(find('守護職'), []);
});

test('every registered faction and field alias reaches the same public name', () => {
  for (const [name, value] of Object.entries(data.factions)) {
    for (const alias of value.aliases || []) {
      const match = search(alias).find(item => item.id === factions[name]);
      assert.equal(match?.title, name, alias);
      assert.equal(match?.kind, value.kind || 'faction');
    }
  }
  assert.equal(search('鹿児島藩')[0].sceneId, kinmon);
});
