const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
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

test('M1 reproduces M0 plus the reviewed M3 edges, direction, dates and evidence at each scene with the full limit', () => {
  for (const { id } of data.scenes) {
    const result = at(id, undefined, last);
    assertSceneRelations(id, {
      people: result.relations, factions: result.factionRelations, incidents: result.incidents
    });
  }
});

test('a period remains visible in 1864 without disclosing its future end or merging it with incident ties', () => {
  const result = at(kinmon, person('kondo'));
  const custody = result.relations.find(r => r.a === 'katamori' && r.b === 'kondo');
  assert.equal(custody.label, '会津藩預かり');
  assert.equal(custody.end, null);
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
    assert.deepEqual(reading.yearOptions(year, ids[0]).scenes.map(s => s.id), [ids[0]]);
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
  // The next period already exists, but its label includes the later partnership.
  assert.equal(withChoshu('1865-choshu')[0].label, null);
  assert.equal(withChoshu('1866-satcho')[0].label, '接近・提携');
  const agreement = sceneId => at(sceneId, person('kido')).relations.some(r => r.a === 'saigo');
  assert.ok(agreement('1866-satcho'));
  assert.ok(!agreement('1866-expedition'));
  assert.deepEqual(['1868-toba', '1868-edo', '1868-tohoku'].map(id => withChoshu(id).length), [1, 0, 0]);
  assert.deepEqual(['1868-toba', '1868-edo', '1868-tohoku'].map(id => at(id).incidents.map(i => i.id).sort()), [
    ['royal-restoration', 'toba-fushimi-battle'], ['edo-castle-surrender', 'koshu-katsunuma'], ['aizu-siege', 'hokuetsu-1868']
  ]);
});

test('history reaches the independent reading limit and preserves multiple periods for a pair exactly once', () => {
  const history = reading.extract({ sceneId: kinmon, limitId: '1866-satcho', target: satsuma, mode: 'history' });
  const ties = history.factionRelations.filter(r => r.a === '薩摩藩' && r.b === '長州藩');
  assert.deepEqual(ties.map(r => r.label).sort(), ['接近・提携', '敵対']);
  assert.deepEqual(history.incidents, []);
  const earlier = reading.extract({ sceneId: '1863-joi', limitId: kinmon, target: person('kido'), mode: 'history' });
  assert.deepEqual(earlier.incidents.map(i => i.id), ['kinmon-conflict']);
  assert.ok(!earlier.relations.some(r => r.a === 'saigo'));
});

test('limited reading suppresses future names, outcomes and unassessed prose even without year numerals', () => {
  const copy = structuredClone(data);
  const marker = '未判定の後日談';
  copy.people.find(p => p.id === 'kido').statuses[kinmon].stance = marker;
  copy.incidents.ikedaya.relations[0].description = marker;
  copy.incidents.ikedaya.participants[0].summary = marker;
  copy.factionRelations.find(r => r.label === '敵対').text = marker;
  const limited = createReading(copy, factionIds);
  for (const mode of ['current', 'history']) {
    const result = limited.extract({ sceneId: kinmon, limitId: kinmon, mode });
    assert.ok(result.people.some(p => p.id === 'kido' && p.display === '桂小五郎'));
    assert.ok(result.incidents.some(i => i.id === 'kinmon-conflict'));
    assert.ok(!result.incidents.some(i => i.id === 'tenguto-uprising-westward'));
    const serialized = JSON.stringify(result);
    assert.ok(!serialized.includes(marker));
    assert.ok(!/薩長盟約|薩長同盟|木戸準一郎|木戸孝允|川路利良|186[5-9]年/.test(serialized));
  }
  assert.ok(!JSON.stringify(at('1858-ansei')).includes('のち失脚'));
  assert.ok(!JSON.stringify(at('1865-choshu')).includes('薩長盟約'));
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

test('unknown targets and scenes beyond the limit cannot fall back to unfiltered data', () => {
  for (const invalid of [at(kinmon, person('constructor')), at('1866-satcho', undefined, kinmon)]) {
    for (const key of ['people', 'factions', 'incidents', 'relations', 'factionRelations']) assert.deepEqual(invalid[key], []);
  }
});

test('recheck prose against the reading boundary before displaying an edited summary', () => {
  const checked = {
    'commercial-treaty-1858': '9400969dc639b0cf92befe41d1b8c9bca8e79b7b857149734c9c89b386392a67',
    'satsuma-britain-1863': 'b996c5c8265040b6f794fb0fe1e170093a214bd8bad5c5a566dcc3a719398e2d',
    'friendship-treaty-1854': 'ffb46f722160030247253887e7a920387b899f72397760750872376674fa6ca5',
    'namamugi-1862': '09cec44ab288fe175ebcc8338edd334b70cb2129a32f2c399fa9e499fc91afbe',
    'harris-arrival-1856': 'e3b5362f28a42c2debfbcd9f0c2e10c0365e2595f41f3259803ec01044b0555d',
    'harris-audience-1857': 'dd04000c9c3cebf0721d85777fbb6a1e48d27a21614b3add76edeb1b5974594d',
    'ansei-purge': 'd7bb7064ff1dfc8929d38e9fca00437439166f9dde202a5f0092790ae73556cd',
    'satsuma-mission-1865': 'bdce37727705938808ed6cc2ba10967b1009821b714a78bff753015ab30c76e3',
    'kameyama-shachu-procurement': '80d6994234be578a8655a9794247851f27bb39ac406f86b3e3ec3bf50953a2d3',
    'edo-castle-surrender': '5fedac10b5b3ca3fab1c5c3d6dec8893f712652a5c6f8cce0af6e75325c2d6eb',
    'august18-coup': '0fe3648f3e9cbc0c46cf171ecdb4f78760bd15dcb5fd7e8ee432b65af3cb2e1c',
    ikedaya: '8dcef0ba296e39e3e9c14110ffeee7c710fbec13b31413918dd78a904f358b9c',
    'kinmon-conflict': '47b826011de54646ba20816f50d18c836a9cb69b8a3a274f341733c80921c953',
    'satcho-agreement': '03718d59d927f62929b1d68e8339aa92cc73ed852c9795a61a2964fc4a41149e'
  };
  const scope = reading.extract({ sceneId: kinmon, limitId: '1868-tohoku', mode: 'history' });
  assert.deepEqual(Object.fromEntries(scope.incidents.filter(i => i.summary).map(i =>
    [i.id, createHash('sha256').update(i.summary).digest('hex')])), checked);
  assert.doesNotMatch(JSON.stringify(at('1854-treaty').incidents), /1858年の自由貿易|mofa_treaty_1858/);
  assert.doesNotMatch(JSON.stringify(at('1862-bunkyu')), /外交要求に発展/);
  assert.doesNotMatch(JSON.stringify(at('1863-joi')), /11月の賠償合意/);
  assert.doesNotMatch(JSON.stringify(at(kinmon)), /恭順後の藩政転換/);
  assert.doesNotMatch(JSON.stringify(at('1867-taisei')), /王政復古の政変|辞官・納地処分/);
  assert.doesNotMatch(JSON.stringify(at('1868-toba')), /江戸開城の事前交渉|駿府会談/);
});
