const assert = require('node:assert/strict');
const test = require('node:test');
const data = require('../../data.json');
const { createDomain } = require('../../src/domain.js');
const { assertSceneRelations } = require('../support/v2-baseline.cjs');
const baseline = require('../fixtures/v2-baseline.json');

test('M0 catalog matches the v1.0.141 inventory', () => {
  const incidents = Object.values(data.incidents);
  const participants = incidents.flatMap(item => item.participants);
  const factions = Object.values(data.factions);
  assert.deepEqual({
    people: data.people.length,
    factions: factions.filter(item => item.kind !== 'field').length,
    fields: factions.filter(item => item.kind === 'field').length,
    scenes: data.scenes.length,
    incidents: incidents.length,
    peopleTies: data.relations.length,
    factionTies: data.factionRelations.length,
    incidentTies: incidents.flatMap(item => item.relations).length,
    participants: participants.length,
    onsite: participants.filter(item => item.involvement === 'onsite').length,
    decision: participants.filter(item => item.involvement === 'decision').length,
    context: participants.filter(item => item.involvement === 'context').length,
    portraits: data.people.filter(item => item.portrait).length,
    sources: Object.keys(data.sources).length
  }, {
    people: 112, factions: 16, fields: 4, scenes: 16, incidents: 40,
    peopleTies: 127, factionTies: 18, incidentTies: 81,
    participants: 182, onsite: 75, decision: 61, context: 46, portraits: 52, sources: 451
  });
});

test('M0 preserves the exact period and incident relations at every scene', () => {
  const domain = createDomain(data);
  assert.deepEqual(data.scenes.map(scene => scene.id), Object.keys(baseline.scenes));
  for (const [index, scene] of data.scenes.entries()) {
    assertSceneRelations(scene.id, {
      people: domain.activeRelations(index),
      factions: domain.activeFactionRelations(index),
      incidents: domain.incidentsAt(index)
    });
  }
});
