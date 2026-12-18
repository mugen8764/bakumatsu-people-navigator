const assert = require('node:assert/strict');
const test = require('node:test');
const data = require('../../data.json');
const { factions } = require('../../schema/v2/id-mappings.json');
const { createReading } = require('../../src/reading.js');
const { createAtlasModel } = require('../../src/atlas-model.js');

const model = createAtlasModel(createReading(data, factions), factions);
const kinmon = '1864-kinmon';
const satcho = '1866-satcho';
const resolve = (kind, id, options = {}) => model.resolve({ sceneId: kinmon, limitId: kinmon, kind, id, ...options });

test('the first diagram reaches Kinmon and Katsura without inferring that Satsuma or Katsura participated directly', () => {
  const satsuma = resolve('faction', 'satsuma');
  const first = satsuma.edges.slice(0, 6);
  const conflict = first.find(e => e.target.id === 'choshu');
  assert.equal(conflict.category, 'period');
  assert.equal(conflict.detail, '敵対');
  assert.ok(conflict.evidence.sourceIds.length);
  assert.ok(first.some(e => e.category === 'member' && satsuma.scene.people.includes(e.target.id)));
  const incident = first.find(e => e.target.id === 'kinmon-conflict');
  assert.equal(incident.category, 'related');
  assert.equal(incident.label, '同時点');
  const battle = resolve(incident.target.kind, incident.target.id);
  const background = battle.edges.find(e => e.target.id === 'kido');
  assert.equal(background.target.title, '桂小五郎');
  assert.equal(background.category, 'context');
  assert.equal(background.detail, '進発への慎重論');
  assert.equal(background.side, '長州側');
  assert.equal(background.target.factionId, undefined);
  const katsura = resolve(background.target.kind, background.target.id);
  assert.equal(katsura.center.role, '京都潜伏・但馬へ逃走');
  assert.deepEqual(katsura.edges.find(e => e.incidentId === battle.center.id).evidence, background.evidence);
  assert.ok(!katsura.edges.some(e => e.category === 'tie'));
});

test('a period and an incident tie retain separate sources and the original incident direction from either endpoint', () => {
  for (const id of ['kondo', 'katamori']) {
    const { edges } = resolve('person', id);
    const pair = edges.filter(e => e.target.id === (id === 'kondo' ? 'katamori' : 'kondo'));
    const period = pair.find(e => e.category === 'period');
    assert.equal(period.detail, '会津藩預かり');
    assert.equal(period.startId, '1863-joi');
    assert.equal(period.endId, null);
    const incident = pair.find(e => e.category === 'tie');
    assert.equal(incident.incidentId, 'ikedaya');
    assert.equal(incident.direction, 'forward');
    assert.equal(incident.from, '松平容保');
    assert.equal(incident.to, '近藤勇');
    assert.deepEqual(incident.evidence.sourceIds, ['ndl_portrait_kondo_detail']);
    assert.notDeepEqual(period.evidence.sourceIds, incident.evidence.sourceIds);
  }
});

test('history preserves separate periods and past names while the scene and its catalog stay selected', () => {
  const options = { mode: 'history', limitId: satcho };
  const history = resolve('faction', 'satsuma', options);
  assert.equal(history.scene.id, kinmon);
  assert.ok(history.incidents.every(i => i.sceneId === kinmon));
  const periods = history.edges.filter(e => e.target.id === 'choshu');
  assert.deepEqual(periods.map(e => e.detail), ['敵対', '接近・提携']);
  const limited = resolve('faction', 'satsuma', { mode: 'history' });
  assert.equal(limited.edges.filter(e => e.target.id === 'choshu').length, 1);
  assert.ok(!JSON.stringify(limited).includes('薩長盟約'));
  const later = resolve('person', 'kido', { ...options, sceneId: satcho });
  assert.equal(later.center.title, '木戸準一郎');
  assert.equal(later.edges.find(e => e.incidentId === 'kinmon-conflict').from, '桂小五郎');
  assert.equal(later.edges.find(e => e.target.id === 'kusaka').sceneId, kinmon);
});

test('a field offers activity classifications only and an unavailable center produces no fabricated edges', () => {
  const medicine = resolve('field', 'medicine-learning');
  assert.ok(medicine.edges.some(e => e.target.id === 'ine'));
  assert.ok(medicine.edges.every(e => e.category === 'field'));
  const missing = resolve('incident', 'satcho-agreement');
  assert.equal(missing.center, null);
  assert.deepEqual(missing.edges, []);
});
