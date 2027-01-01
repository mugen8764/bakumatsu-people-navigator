const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createHash } = require('node:crypto');
const { createDomain } = require('../../src/domain.js');
const { createReading } = require('../../src/reading.js');
const { searchReading } = require('../../src/atlas-search.js');
const data = require('../../data.json');
const domain = createDomain(data);
const reading = createReading(data, require('../../schema/v2/id-mappings.json').factions);

test('M3 keeps the numbered M0 candidates, indexed evidence and decisions in sync', () => {
  const lines = readFileSync(join(__dirname, '../../docs/v2/delta.md'), 'utf8').split(/\r?\n/);
  const rows = lines.filter(line => /^\| \d{2} /.test(line)).map(line => line.split(' | '));
  assert.deepEqual(rows.map(row => Number(row[0].slice(2))), Array.from({ length: 81 }, (_, i) => i + 1));
  // Only the M0 number, category and original wording are fixed. Decisions may change.
  const claims = rows.map(row => row.slice(0, 3).join(' | ')).join('\n');
  assert.equal(createHash('sha256').update(claims).digest('hex'),
    '9f05f8e857d5ac7acbe51d4f0c9e3dd496a1dee1d0af6a68579a2f5bfbc2f1c0');
  const decisions = ['採用', '統合', '保留', '不採用'];
  const categories = { 人物: 1, 追加名称: 9, 独自項目: 5, 線: 66, 計: 81 };
  for (const [category, count] of Object.entries(categories)) {
    const items = rows.filter(row => category === '計' || row[1] === category);
    assert.equal(items.length, count);
    const totals = decisions.map(d => items.filter(row => row[3] === d).length);
    assert.ok(lines.includes(['', category, ...totals, count, ''].join(' | ').trim()), category);
  }
  const ids = new Set();
  for (const name of ['people', 'person-statuses', 'events', 'relations', 'factions', 'places']) {
    const doc = require('../../data/' + name + '.json');
    for (const list of Object.values(doc).filter(Array.isArray)) {
      for (const item of list) {
        ids.add(item.id);
        for (const tie of item.relations || []) ids.add(tie.id);
      }
    }
  }
  const refs = cell => Array.from(cell.matchAll(/`([\w-]+)`/g), m => m[1]);
  for (const [no, , , decision, reason, target, sources] of rows) {
    assert.ok(decisions.includes(decision) && reason.trim() && refs(target).length && refs(sources).length, no);
    for (const id of refs(target)) assert.ok(ids.has(id), no + ' ' + id);
    for (const id of refs(sources)) {
      const source = data.sources[id];
      assert.ok(source?.locator && source.contentCheckedAt, no + ' ' + id);
      assert.ok(lines.includes('| `' + id + '` | ' + source.locator + ' |'), id);
    }
  }
});

test('Harris visits precede the treaty, with no intervening navigation scenes or earlier disclosure', () => {
  const ids = ['harris-arrival-1856', 'harris-audience-1857', 'commercial-treaty-1858'];
  const history = domain.incidentHistoryFor('harris').map(x => x.incident);
  assert.deepEqual(history.map(i => i.id), ids);
  assert.deepEqual(history.map(i => i.date), [
    '1856年8月21日（安政3年7月21日・旧暦）', '1857年12月7日（安政4年10月21日・旧暦）', '1858年7月29日（安政5年6月19日・旧暦）'
  ]);
  assert.deepEqual(history[0].relations, []);
  assert.deepEqual(history[0].placeIds, ['shimoda']);
  assert.deepEqual(history[1].placeIds, ['edo']);
  for (const year of [1856, 1857]) {
    const gap = reading.yearOptions(year, '1858-ansei');
    assert.deepEqual(gap.scenes, []);
    assert.equal(gap.previous.id, '1854-treaty');
  }
  for (const mode of ['current', 'history']) {
    const scope = { sceneId: '1854-treaty', limitId: '1854-treaty', mode };
    assert.equal(reading.extract(scope).people.some(p => p.id === 'harris'), mode === 'history');
    assert.equal(searchReading(reading, 'ハリス', scope)[0].sceneId, '1858-ansei');
    const atTreaty = reading.extract({ sceneId: '1858-ansei', limitId: '1858-ansei', mode,
      target: { kind: 'person', id: 'harris' } });
    assert.deepEqual(atTreaty.incidents.map(i => i.id), ids);
    assert.doesNotMatch(JSON.stringify(atTreaty.incidents[1]), /死去|署名|井上清直|岩瀬忠震/);
  }
});

test('the Satsuma mission is separate from the main event and from procurement', () => {
  const id = 'godai-tomoatsu';
  const person = domain.getPerson(id);
  const index = domain.sceneById.get('1865-choshu').index;
  assert.equal(person.name, '五代友厚');
  assert.equal(domain.statusAt(person, index).display, '五代才助');
  assert.equal(domain.statusAt(person, index - 1), null);
  assert.equal(domain.statusAt(person, index + 1), null);
  assert.deepEqual(person.events, []);
  assert.ok(!data.events[data.scenes[index].event].people.includes(id));
  assert.deepEqual(domain.incidentHistoryFor(id).map(x => x.incident.id), ['satsuma-mission-1865']);
  assert.equal(domain.relationsFor(id, index).length, 0);
});

test('the Kameyama record keeps the founding, procurement and subsequent date together', () => {
  const id = 'kameyama-shachu-procurement';
  const available = limitId => reading.extract({ sceneId: '1865-choshu', limitId }).incidents.find(i => i.id === id);
  const founding = available('1865-choshu');
  assert.deepEqual(founding, available('1866-satcho'));
  assert.equal(founding.title, data.incidents[id].title);
  assert.deepEqual(founding.participants.map(p => p.personId), data.incidents[id].participants.map(p => p.personId));
  assert.deepEqual(founding.evidence.sourceIds, data.incidents[id].evidence.sourceIds);
  assert.deepEqual(founding.relations.map(r => r.id), data.incidents[id].relations.map(r => r.id));
  assert.match(available('1866-satcho').summary, /薩摩藩.*支援.*結成.*近藤長次郎.*長州藩/);
  assert.deepEqual(available('1866-satcho').date, data.incidents[id].date);
});
