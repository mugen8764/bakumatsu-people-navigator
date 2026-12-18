const assert = require('node:assert/strict');
const test = require('node:test');
const data = require('../../data.json');
const { factions } = require('../../schema/v2/id-mappings.json');
const { createReading } = require('../../src/reading.js');
const { searchReading } = require('../../src/search.js');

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
  assert.deepEqual(later.map(item => [item.id, item.title, item.sceneId]), [['kido', '木戸準一郎', satcho]]);
});

test('A7: moving the limit back removes later names, roles, events and search-only aliases', () => {
  for (const mode of ['current', 'history']) {
    assert.equal(search('薩長盟約', { limitId: satcho, mode })[0].sceneId, satcho);
    for (const query of ['薩長盟約', '木戸準一郎', 'きどたかよし', '川路利良', '学兵隊長', '人斬り以蔵']) {
      assert.deepEqual(search(query, { mode }), [], query);
    }
  }
  assert.deepEqual(search('八月十八日の政変', { sceneId: '1863-joi', limitId: '1863-joi' }), []);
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
  const person = { id: 'example', sceneId: kinmon, display: '人物', role: '京都守護職', stance: '後に就任' };
  const fixture = { extract: () => ({ people: [person], factions: [], incidents: [] }) };
  const find = query => searchReading(fixture, query, { sceneId: kinmon, limitId: kinmon });
  assert.equal(find('守護職')[0].role, '京都守護職');
  assert.deepEqual(find('後に就任'), []);
  person.role = null;
  assert.deepEqual(find('守護職'), []);
});
