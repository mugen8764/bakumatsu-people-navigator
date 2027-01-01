const assert = require('node:assert/strict');
const test = require('node:test');
const data = require('../../data.json');
const { factions: factionIds } = require('../../schema/v2/id-mappings.json');
const { createReading } = require('../../src/reading.js');
const { assertSceneRelations } = require('../support/v2-baseline.cjs');

const reading = createReading(data, factionIds);
const kinmon = '1864-kinmon';
const last = data.scenes.at(-1).id;
const person = id => ({ kind: 'person', id });
const satsuma = { kind: 'faction', id: 'satsuma' };
const at = (sceneId, target, limitId = sceneId) => reading.extract({ sceneId, target, limitId });

test('all scenes reproduce M0 plus the reviewed M3 edges, direction, dates and evidence regardless of legacy limit', () => {
  for (const { id } of data.scenes) {
    const result = at(id, undefined, data.scenes[0].id);
    assert.deepEqual(result, at(id, undefined, last));
    assertSceneRelations(id, {
      people: result.relations, factions: result.factionRelations, incidents: result.incidents
    });
  }
});

test('a period has dated endpoints in 1864 and is separate from incident ties', () => {
  const result = at(kinmon, person('kondo'));
  const custody = result.relations.find(r => r.a === 'katamori' && r.b === 'kondo');
  assert.equal(custody.label, '会津藩預かり');
  assert.equal(data.scenes[custody.end].id, '1868-edo');
  assert.ok(result.relations.every(r => r.a === 'kondo' || r.b === 'kondo'));
  assert.deepEqual(result.incidents.map(i => i.id), ['ikedaya']);
  const tie = result.incidents[0].relations.find(r => r.id === 'ikedaya-katamori-kondo');
  assert.equal(tie.direction, 'forward');
  assert.equal(tie.label, '預かり・治安維持');
  assert.deepEqual(tie.evidence.sourceIds, data.incidents.ikedaya.relations.find(r => r.id === tie.id).evidence.sourceIds);
});

test('Ikedaya distinguishes the people on site, decision makers and background without connecting all pairs', () => {
  const { incidents } = at(kinmon, { kind: 'incident', id: 'ikedaya' });
  assert.deepEqual(incidents.map(i => i.id), ['ikedaya']);
  const [incident] = incidents;
  for (const [id, involvement] of [['kondo', 'onsite'], ['hijikata', 'decision'], ['katamori', 'context']]) {
    const actual = incident.participants.find(p => p.personId === id);
    const source = data.incidents.ikedaya.participants.find(p => p.personId === id);
    assert.equal(actual.involvement, involvement);
    assert.equal(actual.role, source.role);
    assert.equal(actual.side, source.side);
    assert.deepEqual(actual.evidence.sourceIds, source.evidence.sourceIds);
  }
  assert.ok(!incident.relations.some(r => [r.aPersonId, r.bPersonId].includes('nagakura')));
});

test('royal restoration uses the recorded 1867 date and participants rather than the 1868 parent offices', () => {
  const target = { kind: 'incident', id: 'royal-restoration' };
  const [incident] = at('1868-toba', target).incidents;
  assert.equal(incident.sceneId, '1868-toba');
  assert.equal(incident.date, '1867年12月9日（旧暦）');
  const okubo = incident.participants.find(p => p.personId === 'okubo');
  assert.equal(okubo.displayName, '大久保一蔵');
  assert.equal(okubo.role, '政変の計画者');
  assert.equal(okubo.side, '薩摩・新政府側');
  assert.deepEqual(at('1867-taisei', target).incidents, []);
});

test('year navigation lists individual scenes or explicitly points to a previous record for a missing year', () => {
  for (const [year, ids] of [
    [1863, ['1863-joi', '1863-aug18']],
    [1866, ['1866-satcho', '1866-expedition']],
    [1868, ['1868-toba', '1868-edo', '1868-tohoku']]
  ]) {
    const result = reading.yearOptions(year, last);
    assert.deepEqual(result.scenes.map(s => s.id), ids);
    assert.equal(result.previous, null);
    assert.deepEqual(reading.yearOptions(year, ids[0]).scenes.map(s => s.id), ids);
  }
  const gap = reading.yearOptions(1861, kinmon);
  assert.deepEqual(gap.scenes, []);
  assert.equal(gap.previous.id, '1860-sakurada');
  assert.equal(gap.previous.year, 1860);
  assert.equal(reading.yearOptions(1852, kinmon).previous, null);
});

test('same-year scenes have distinct records and do not carry expired ties forward', () => {
  const withChoshu = sceneId => at(sceneId, satsuma).factionRelations.filter(r => r.b === '長州藩');
  assert.deepEqual(withChoshu('1863-joi'), []);
  assert.equal(withChoshu('1863-aug18')[0].label, '敵対');
  assert.equal(withChoshu(kinmon)[0].label, '敵対');
  assert.equal(withChoshu('1865-choshu')[0].label, '接近・提携');
  assert.equal(withChoshu('1866-satcho')[0].label, '接近・提携');
  const agreement = sceneId => at(sceneId, person('kido')).relations.some(r => r.a === 'saigo');
  assert.ok(agreement('1866-satcho'));
  assert.ok(!agreement('1866-expedition'));
  assert.deepEqual(['1868-toba', '1868-edo', '1868-tohoku'].map(id => withChoshu(id).length), [1, 0, 0]);
  assert.deepEqual(['1868-toba', '1868-edo', '1868-tohoku'].map(id => at(id).incidents.map(i => i.id).sort()), [
    ['royal-restoration', 'toba-fushimi-battle'], ['edo-castle-surrender', 'koshu-katsunuma'], ['aizu-siege', 'hokuetsu-1868']
  ]);
});

test('history spans the full timeline and preserves multiple periods for a pair exactly once', () => {
  const history = reading.extract({ sceneId: kinmon, limitId: '1866-satcho', target: satsuma, mode: 'history' });
  const ties = history.factionRelations.filter(r => r.a === '薩摩藩' && r.b === '長州藩');
  assert.deepEqual(ties.map(r => r.label).sort(), ['接近・提携', '敵対']);
  assert.deepEqual(history.incidents, []);
  const earlier = reading.extract({ sceneId: '1863-joi', limitId: kinmon, target: person('kido'), mode: 'history' });
  assert.ok(earlier.incidents.some(i => i.id === 'kinmon-conflict'));
  assert.ok(earlier.incidents.some(i => i.id === 'satcho-agreement'));
  assert.ok(earlier.relations.some(r => r.a === 'saigo'));
});

test('neither current nor history exposes editorial prose, private fields or unreviewed notes', () => {
  const copy = structuredClone(data);
  const marker = '未判定の後日談';
  copy.people.find(p => p.id === 'kido').statuses[kinmon].stance = marker;
  copy.incidents.ikedaya.relations[0].description = marker;
  copy.incidents.ikedaya.participants[0].summary = marker;
  copy.factionRelations.find(r => r.label === '敵対').text = marker;
  copy.people.find(p => p.id === 'kido').evidence.note = marker;
  copy.incidents.ikedaya.evidence.note = marker;
  copy.incidents.ikedaya.relations[0].evidence.note = marker;
  copy.factions['薩摩藩'].evidence.note = marker;
  copy.relations[0].private = marker;
  copy.scenes[7].evidence.note = marker;
  const limited = createReading(copy, factionIds);
  for (const mode of ['current', 'history']) {
    const result = limited.extract({ sceneId: kinmon, limitId: kinmon, mode });
    assert.ok(result.people.some(p => p.id === 'kido' && p.display === '桂小五郎'));
    assert.ok(result.incidents.some(i => i.id === 'kinmon-conflict'));
    assert.ok(result.incidents.some(i => i.id === 'tenguto-uprising-westward'));
    const serialized = JSON.stringify(result);
    assert.ok(!serialized.includes(marker));
    assert.equal(result.incidents.some(i => i.id === 'satcho-agreement'), mode === 'history');
    assert.ok(!serialized.includes('"note":'));
  }
});

test('a field groups people without asserting a political alliance or direct incident participation', () => {
  const result = at(kinmon);
  const field = result.factions.find(f => f.id === 'medicine-learning');
  assert.equal(field.kind, 'field');
  assert.equal(result.factions.find(f => f.id === 'satsuma').kind, 'faction');
  const selected = at(kinmon, { kind: 'field', id: field.id });
  assert.ok(selected.people.some(p => p.id === 'ine' && p.factionId === field.id));
  assert.deepEqual(selected.factionRelations, []);
  assert.deepEqual(selected.incidents, []);
});

test('review status stays attached to the correct status, incident or participant', () => {
  const people = at(kinmon).people;
  assert.equal(people.find(p => p.id === 'kawaji').display, '川路正之進');
  const official = people.find(p => p.id === 'kawaji-toshiakira');
  assert.equal(official.display, '川路聖謨');
  assert.equal(official.evidence.reviewStatus, 'needs_review');
  const { incidents } = at('1867-taisei');
  assert.equal(incidents.find(i => i.id === 'omiya-1867').evidence.reviewStatus, 'disputed');
  const paris = incidents.find(i => i.id === 'paris-exposition-1867');
  const shogun = paris.participants.find(p => p.personId === 'yoshinobu');
  assert.equal(shogun.evidence.reviewStatus, 'needs_review');
  assert.ok(!Object.hasOwn(shogun.evidence, 'note'));
});

test('unknown targets and unknown scenes cannot fall back to unfiltered data', () => {
  for (const invalid of [at(kinmon, person('constructor')), at('unknown', undefined, kinmon), at(kinmon, { kind: 'incident', id: '__proto__' })]) {
    for (const key of ['people', 'factions', 'incidents', 'relations', 'factionRelations']) assert.deepEqual(invalid[key], []);
  }
});

test('all public introductions retain their own evidence separately from status and role records', () => {
  const scope = reading.extract({ sceneId: kinmon, mode: 'history' });
  for (const p of data.people) {
    const records = scope.people.filter(i => i.id === p.id);
    assert.ok(records.length, p.id);
    for (const r of records) check(r.intro, r.introEvidence, p.oneLine, p.evidence);
  }
  for (const [name, f] of Object.entries(data.factions)) {
    const records = scope.factions.filter(i => i.id === factionIds[name]);
    assert.ok(records.length, name);
    for (const r of records) check(r.intro, r.introEvidence, f.summary, f.evidence);
  }
  for (const i of Object.values(data.incidents)) {
    const r = scope.incidents.find(item => i.id === item.id);
    check(r.summary, r.evidence, i.summary, i.evidence);
    assert.equal(r.date, i.date);
    assert.equal(r.sceneId, i.sceneId);
  }
  for (const s of data.scenes) {
    const r = scope.scenes.find(item => item.id === s.id);
    const source = s.id === '1866-satcho' ? data.events[s.event] : s;
    check(r.summary, r.summaryEvidence, source.summary || source.description, source.evidence);
  }
  function check(text, evidence, expected, source) {
    assert.ok(text.trim());
    assert.equal(text, expected);
    assert.deepEqual(evidence, { reviewStatus: source.reviewStatus, sourceIds: source.sourceIds });
    assert.ok(evidence.sourceIds.every(id => data.sources[id]?.url.startsWith('https://')));
    if (source.reviewStatus === 'verified') assert.ok(evidence.sourceIds.length);
  }
});
