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

test('the Satsuma guide keeps all contemporary incidents and their sources separate from the edges', () => {
  const satsuma = resolve('faction', 'satsuma');
  const first = satsuma.edges.slice(0, 6);
  const conflict = first.find(e => e.target.id === 'choshu');
  assert.equal(conflict.category, 'period');
  assert.equal(conflict.detail, '敵対');
  assert.ok(conflict.evidence.sourceIds.length);
  assert.ok(first.some(e => e.category === 'member' && satsuma.scene.people.includes(e.target.id)));
  assert.ok(satsuma.edges.every(e => e.target.kind !== 'incident'));
  assert.deepEqual(satsuma.guide.map(i => i.id),
    ['kinmon-conflict', 'first-choshu-expedition', 'ikedaya', 'shimonoseki-1864', 'tenguto-uprising-westward']);
  for (const i of satsuma.guide) {
    assert.equal(i.kind, 'incident');
    assert.ok(i.evidence.sourceIds.length);
    assert.deepEqual(resolve(i.kind, i.id).center.evidence, i.evidence);
  }
  assert.deepEqual(resolve('faction', 'tosa').guide, []); // Present, but absent from the parent scene index.
});

test('following Katsura from Kinmon preserves the background role and the separate status record', () => {
  const battle = resolve('incident', 'kinmon-conflict');
  const background = battle.edges.find(e => e.target.id === 'kido');
  assert.equal(background.target.title, '桂小五郎');
  assert.equal(background.category, 'context');
  assert.equal(background.detail, '進発への慎重論');
  assert.equal(background.side, '長州側');
  assert.equal(background.target.factionId, undefined);
  const katsura = resolve(background.target.kind, background.target.id, { via: battle.center.id });
  assert.deepEqual(katsura.origin, katsura.edges.find(e => e.incidentId === battle.center.id));
  assert.equal(katsura.origin.detail, background.detail);
  assert.deepEqual(katsura.origin.evidence, background.evidence);
  assert.equal(katsura.center.role, '京都潜伏・但馬へ逃走');
  assert.deepEqual(katsura.center.evidence.sourceIds, ['kyoto_kido_1862']);
  assert.ok(!katsura.edges.some(e => e.category === 'tie'));
  assert.equal(resolve('person', 'kido').origin, null);
  assert.equal(resolve('person', 'kido', { via: 'ikedaya' }).origin, null);
});

test('the mission appears in the Satsuma guide without adding the clan to the main Choshu event', () => {
  const view = resolve('faction', 'satsuma', { sceneId: '1865-choshu', limitId: '1865-choshu' });
  assert.ok(!view.scene.factionIds.includes('satsuma'));
  assert.deepEqual(view.guide.map(i => i.id), ['satsuma-mission-1865']);
  assert.equal(view.focusIncident.id, 'satsuma-mission-1865');
  assert.ok(!view.edges.some(e => e.target.kind === 'incident'));
});

test('turning points keep their own evidence and never fall back to the first guide item', () => {
  const sceneId = '1865-choshu';
  const reform = data.factionStates[sceneId]['長州藩'];
  for (const limitId of [sceneId, '1869-hakodate']) {
    const view = resolve('faction', 'choshu', { sceneId, limitId, mode: 'history' });
    assert.equal(view.focusIncident, null);
    assert.equal(view.center.turningPoint, reform.goal);
    assert.deepEqual(view.center.evidence, reform.evidence);
  }
  const bakufu = resolve('faction', 'bakufu');
  assert.ok(bakufu.guide.length);
  assert.equal(bakufu.focusIncident, null);
  assert.equal(bakufu.center.turningPoint, null);
  assert.equal(resolve('faction', 'shinsengumi').focusIncident.id, 'ikedaya');
});

test('the origin identifies the specific incident role even with the same office and several incident ties', () => {
  const ikedaya = resolve('person', 'katamori', { via: 'ikedaya' });
  const battle = resolve('person', 'katamori', { via: 'kinmon-conflict' });
  assert.equal(ikedaya.origin.detail, '京都守護職');
  assert.equal(battle.origin.detail, ikedaya.origin.detail);
  assert.equal(ikedaya.origin.label, '背景');
  assert.equal(battle.origin.label, '意思決定');
  assert.deepEqual(ikedaya.origin.evidence.sourceIds, ['ndl_portrait_kondo_detail']);
  assert.deepEqual(battle.origin.evidence.sourceIds, ['ndl_portrait_katamori_detail']);
  assert.notDeepEqual(ikedaya.origin.evidence, ikedaya.center.evidence);
});

test('the origin keeps the incident-specific name and role even with a stale limit', () => {
  const envoy = resolve('person', 'takasugi', { via: 'shimonoseki-1864' });
  assert.equal(envoy.origin.from, '宍戸刑馬');
  assert.equal(envoy.origin.label, '現場');
  assert.equal(envoy.center.title, '高杉晋作');
  const via = 'first-choshu-expedition';
  assert.equal(resolve('person', 'takasugi', { via, limitId: '1865-choshu' }).origin.detail, '恭順後の藩政転換への接続');
  assert.equal(resolve('person', 'takasugi', { via }).origin.detail, '恭順後の藩政転換への接続');
});

test('a period and an incident tie retain separate sources and the original incident direction from either endpoint', () => {
  for (const id of ['kondo', 'katamori']) {
    const { edges } = resolve('person', id);
    const pair = edges.filter(e => e.target.id === (id === 'kondo' ? 'katamori' : 'kondo'));
    const period = pair.find(e => e.category === 'period');
    assert.equal(period.detail, '会津藩預かり');
    assert.equal(period.startId, '1863-joi');
    assert.equal(period.endId, '1868-edo');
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
  assert.deepEqual([...new Set(history.guide.map(i => i.sceneId))],
    [kinmon, '1868-toba', '1867-taisei', '1866-expedition', satcho, '1865-choshu', '1863-aug18', '1863-joi', '1862-bunkyu', '1858-ansei', '1853-blackships']);
  assert.ok(history.guide.some(i => i.id === 'tenguto-uprising-westward'));
  const choshu = resolve('faction', 'choshu', { ...options, sceneId: '1863-aug18' });
  assert.equal(choshu.guide[0].id, 'august18-coup');
  assert.ok(choshu.guide.some(i => i.sceneId === '1865-choshu'));
  const periods = history.edges.filter(e => e.target.id === 'choshu');
  assert.deepEqual(periods.map(e => e.detail), ['敵対', '接近・提携']);
  assert.deepEqual(resolve('faction', 'satsuma', { mode: 'history' }), history);
  const current = resolve('faction', 'satsuma');
  assert.equal(current.edges.filter(e => e.target.id === 'choshu').length, 1);
  assert.equal(current.edges.find(e => e.target.id === 'choshu').detail, '敵対');
  const later = resolve('person', 'kido', { ...options, sceneId: satcho, via: 'kinmon-conflict' });
  assert.equal(later.origin, null);
  assert.equal(later.center.title, '木戸準一郎');
  assert.equal(later.edges.find(e => e.incidentId === 'kinmon-conflict').from, '桂小五郎');
  assert.equal(later.edges.find(e => e.target.id === 'kusaka').sceneId, kinmon);
});

test('a field offers activity classifications only and an unavailable center produces no fabricated edges', () => {
  const medicine = resolve('field', 'medicine-learning');
  assert.deepEqual(medicine.guide, []);
  assert.ok(medicine.edges.some(e => e.target.id === 'ine'));
  assert.ok(medicine.edges.every(e => e.category === 'field'));
  const missing = resolve('incident', 'satcho-agreement');
  assert.equal(missing.center, null);
  assert.deepEqual(missing.edges, []);
});

test('the two sides of a domain link preserve origin, return to membership and activity fields', () => {
  let origins = 0;
  for (const [index, scene] of data.scenes.entries()) {
    for (const person of data.people) {
      const [start, end] = person.activeRange;
      if (index < start || index > end) continue;
      const status = data.scenes.slice(start, index + 1).map(s => person.statuses[s.id]).filter(Boolean).at(-1);
      if (status?.factionRelation !== 'origin') continue;
      const name = status.faction || person.defaultFaction;
      const group = factions[name];
      const options = { sceneId: scene.id };
      const p = resolve('person', person.id, options);
      const f = resolve('faction', group, options);
      assert.equal(p.center.affiliation, 'origin');
      assert.equal(p.edges.find(e => e.target.id === group).label, '出身藩');
      assert.equal(f.edges.find(e => e.target.id === person.id).label, '出身藩');
      origins++;
    }
  }
  assert.equal(origins, 11);
  for (const id of ['ryoma','nakaoka']) {
    assert.equal(resolve('person', id, { sceneId: '1867-taisei' }).center.affiliation, 'member');
  }
  for (const id of ['arimura','yoshida-toshimaro']) {
    assert.equal(resolve('person', id, { sceneId: '1860-sakurada' }).center.affiliation, 'related');
  }
  assert.equal(resolve('person', 'yoshida-toshimaro', { sceneId: '1862-bunkyu' }).center.affiliation, 'member');
  assert.equal(resolve('person', 'ine').center.affiliation, 'field');
});

test('current labels are independent of period labels and January is distinct from the Edo surrender', () => {
  for (const mode of ['current','history']) {
    const view = resolve('faction', 'satsuma', { sceneId: '1865-choshu', mode });
    const tie = view.edges.find(e => e.target.id === 'choshu' && e.sceneId === view.scene.id);
    assert.equal(tie.pointLabel, '接近');
    assert.equal(tie.detail, '接近・提携');
    const bakufu = resolve('faction', 'bakufu', { sceneId: '1858-ansei', mode });
    assert.equal(bakufu.edges.find(e => e.target.id === 'imperial-court').pointLabel, '勅許問題');
    const yamaoka = resolve('person', 'yamaoka', { sceneId: '1868-toba', mode });
    const talks = yamaoka.edges.find(e => e.detail === '駿府会談');
    assert.equal(talks.startId, '1868-toba');
    assert.equal(talks.episodeId, '1868-edo');
    assert.equal(yamaoka.center.title, '山岡鉄太郎');
    assert.equal(talks.from, '山岡鉄舟');
    for (const [a, b, label] of [
      ['katsu', 'yamaoka', '江戸開城の事前交渉'],
      ['yamaoka', 'saigo', '駿府会談'],
      ['tenshoin', 'saigo', '徳川家への寛典嘆願'],
      ['kondo', 'hijikata', '甲陽鎮撫隊から流山へ']
    ]) {
      for (const [person, other] of [[a, b], [b, a]]) {
        const january = resolve('person', person, { sceneId: '1868-toba', mode });
        const episode = january.edges.find(e => e.detail === label);
        assert.equal(episode.sceneId, '1868-toba');
        assert.equal(episode.endId, '1868-edo');
        assert.deepEqual(episode.target, resolve('person', other, { sceneId: '1868-edo' }).center);
      }
    }
  }
});
