const assert = require('node:assert/strict');
const test = require('node:test');
const data = require('../../data.json');
const { factions } = require('../../schema/v2/id-mappings.json');
const { createReading } = require('../../src/reading.js');
const { createAtlasModel } = require('../../src/atlas-model.js');
const { createAtlasState } = require('../../src/atlas-state.js');
const { describe } = require('../../src/atlas-map.js');

const reading = createReading(data, factions);
const model = createAtlasModel(reading, factions);
const routes = createAtlasState(data, factions, model);
const kinmon = '1864-kinmon';

test('major events use only their index and incident maps keep their own dates, locations and sources', () => {
  for (const s of data.scenes) {
    const major = data.events[s.event];
    const view = model.resolve({ sceneId: s.id, id: s.event, kind: 'event' });
    const map = describe(data, view);
    assert.equal(map.event.title, s.title);
    assert.ok(map.event.date.includes(String(s.year)) && map.event.date.includes(s.date));
    assert.equal(map.event.summary, view.center.summary);
    assert.deepEqual(map.places.map(p => p.id), major.places);
    assert.deepEqual(view.actors.map(p => p.id), major.people);
    assert.deepEqual(view.groups.map(g => g.id).sort(), major.factions.map(f => factions[f]).sort());
    assert.deepEqual(view.edges, []);
    for (const i of Object.values(data.incidents).filter(i => i.sceneId === s.id)) {
      const detail = model.resolve({ sceneId: s.id, id: i.id, kind: 'incident' });
      const mapped = describe(data, detail);
      assert.equal(mapped.event.date, i.date);
      assert.equal(mapped.event.summary, i.summary);
      assert.deepEqual(mapped.event.evidence.sourceIds, i.evidence.sourceIds);
      assert.deepEqual(mapped.places.map(p => p.id), i.placeIds);
      assert.equal(mapped.event.evidence.reviewStatus, i.evidence.reviewStatus);
      for (const role of i.participants) {
        const person = model.resolve({ sceneId: s.id, id: role.personId, kind: 'person', via: i.id });
        assert.equal(person.origin.from, role.displayName);
        assert.equal(person.origin.detail, role.role);
        assert.equal(describe(data, person).event.id, i.id);
      }
    }
  }
});

test('places can be both a setting and personal, without promoting a related place to a setting', () => {
  const map = describe(data, model.resolve({ sceneId: kinmon, kind: 'person', id: 'kido', via: 'kinmon-conflict' }));
  const byId = id => map.places.find(p => p.id === id);
  assert.equal(byId('kyoto').type, 'site');
  assert.equal(byId('kyoto').personal, true);
  assert.equal(byId('hagi').type, 'personal');
  assert.equal(byId('edo').type, 'personal');
  assert.equal(byId('shimonoseki'), undefined);
  const all = describe(data, model.resolve({ sceneId: kinmon, kind: 'faction', id: 'satsuma' }));
  assert.equal(all.places.find(p => p.id === 'hagi').type, 'related');
  assert.equal(all.places.find(p => p.id === 'kyoto').type, 'site');
  const earlier = describe(data, model.resolve({ sceneId: '1858-ansei', kind: 'incident', id: 'harris-arrival-1856' }));
  assert.equal(earlier.event.date.slice(0, 5), '1856年');
  assert.deepEqual(earlier.places.map(p => p.id), ['shimoda']);
});

test('preview URLs preserve each target, same-year scene and view, ignoring an obsolete limit', () => {
  const scope = reading.extract({ sceneId: kinmon, mode: 'history' });
  for (const item of [...scope.people.map(i => ({ ...i, kind: 'person' })), ...scope.factions,
    ...scope.incidents.map(i => ({ ...i, kind: 'incident' })),
    ...scope.scenes.map(s => ({ kind: 'event', id: s.event, sceneId: s.id }))]) {
    const { kind, id, sceneId } = item;
    for (const view of ['graph','list','map','compare']) {
      const state = routes.restore({ kind, id, sceneId, view, mode: 'history', filter: 'person' });
      const hash = routes.toHash(state);
      assert.doesNotMatch(hash, /limit/);
      assert.deepEqual(routes.fromHash('#' + hash + '&limit=1853-blackships'), state);
      assert.equal(state.id, id);
      assert.equal(state.sceneId, sceneId);
    }
  }
});

test('invalid values never become dynamic selectors, foreign context or playback instructions', () => {
  const invalid = routes.fromHash('#scene=1868-edo&view=unknown&person=constructor&via=ikedaya&filter=xxx&mode=all&limit=xx');
  assert.equal(invalid.sceneId, '1868-edo');
  assert.equal(invalid.kind, 'event');
  assert.equal(invalid.id, 'edo_surrender');
  assert.equal(invalid.view, 'graph');
  assert.equal(invalid.mode, 'current');
  assert.equal(invalid.filter, 'all');
  const stale = routes.restore({ kind: 'person', id: 'kido', sceneId: kinmon, view: 'map', via: 'ikedaya',
    place: '__proto__', speed: -2, remaining: Infinity, playing: true, limitId: '1853-blackships', page: -2 });
  assert.equal(stale.id, 'kido');
  assert.equal(stale.via, null);
  assert.equal(stale.place, '');
  assert.equal(stale.speed, 1);
  assert.equal(stale.remaining, 1);
  assert.equal(stale.page, 0);
  assert.equal(stale.playing, undefined);
  assert.equal(stale.limitId, undefined);
  assert.equal(routes.fromHash('#person=godai-tomoatsu&scene=outdated').sceneId, '1865-choshu');
  assert.equal(routes.fromHash('#person=kido').sceneId, kinmon);
  assert.equal(routes.fromHash('#field=medicine-learning').id, 'medicine-learning');
  assert.equal(routes.restore({ ...stale, edge: 2, limitId: kinmon }).edge, -1);
  assert.equal(routes.fromHash('#event=kinmon-conflict').kind, 'incident');
  assert.equal(routes.fromHash('#faction=薩摩藩').id, 'satsuma');
});
