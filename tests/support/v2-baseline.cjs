const assert = require('node:assert/strict');
const baseline = require('../fixtures/v2-baseline.json');
const { scenes } = require('../../data.json');
const { personRelations, factionRelations } = require('../../data/relations.json');
const { factions, personRelationTypes } = require('../../schema/v2/id-mappings.json');

// M3 changes two records. Keep all other comparisons against the original M0 fixture.
const oldVoyage = 'person-relation-perry-sho-in-1853-blackships-conflict';
const voyage = 'person-relation-perry-sho-in-1854-treaty-conflict';
const audience = 'audience-harris-iesada';
const changes = {
  [voyage]: {
    ...baseline.records[oldVoyage], start: '1854-treaty', label: '艦隊への渡航願を拒否',
    sourceIds: ['hagi_shoin_timeline', 'ndl_history_shoin', 'ndl_portrait_shoin_detail']
  },
  [audience]: {
    a: 'harris', b: 'iesada', type: 'incident', incident: 'harris-audience-1857',
    date: '1857年12月7日（安政4年10月21日・旧暦）', label: '将軍に謁見', direction: 'forward',
    sourceIds: ['mofa_parkes_escort', 'tokyo_library_harris_audience'], reviewStatus: 'verified'
  }
};

function details({ label, evidence, direction = 'none' }) {
  return { label, direction, sourceIds: evidence.sourceIds.toSorted(), reviewStatus: evidence.reviewStatus };
}

// The legacy projection omits period IDs. Look them up without depending on array order.
function period(relation, faction) {
  const a = faction ? factions[relation.a] : relation.a;
  const b = faction ? factions[relation.b] : relation.b;
  const start = scenes[relation.start].id;
  const end = scenes[relation.end].id;
  const type = faction ? 'faction' : personRelationTypes[relation.type];
  const source = faction
    ? factionRelations.find(r => r.aFactionId === a && r.bFactionId === b && r.startSceneId === start)
    : personRelations.find(r => r.aPersonId === a && r.bPersonId === b && r.startSceneId === start && r.typeId === type);
  assert.ok(source, `No period ID for ${a}, ${b}, ${start}, ${type}`);
  return [source.id, { a, b, type, start, end, ...details(relation) }];
}

function assertSceneRelations(sceneId, { people, factions, incidents }) {
  const entries = [
    ...people.map(r => period(r, false)),
    ...factions.map(r => period(r, true)),
    ...incidents.flatMap(({ id, date, relations }) => relations.map(r => [r.id, {
      a: r.aPersonId, b: r.bPersonId, type: 'incident', incident: id, date, ...details(r)
    }]))
  ];
  // Keep duplicates visible even when IDs and counts would otherwise look correct.
  const expected = baseline.scenes[sceneId].filter(id => id !== oldVoyage);
  if (sceneId === '1854-treaty') expected.push(voyage);
  if (sceneId === '1858-ansei') expected.push(audience);
  assert.deepEqual(entries.map(([id]) => id).sort(), expected.sort(), sceneId);
  for (const [id, record] of entries) assert.deepEqual(record, changes[id] || baseline.records[id], `${sceneId} / ${id}`);
}

module.exports = { assertSceneRelations };
