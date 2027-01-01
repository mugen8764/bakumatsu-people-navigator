(function exposeAtlasSearch(root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./search.js') : root.BM_SEARCH);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BM_ATLAS_SEARCH = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, search => {
  'use strict';
  const { normalise } = search;

  // A query can reach any date, but only selecting a result changes the scene.
  function searchReading(reading, query, { sceneId, mode = 'current' }) {
    const needle = normalise(query);
    const { people, factions, incidents, scenes } = reading.extract({ sceneId, mode: needle ? 'history' : mode });
    const matches = new Map();
    function add(kind, item, title, terms = [], role = null) {
      const names = [title, ...terms].map(normalise);
      let rank;
      if (!needle || names.includes(needle)) rank = 0;
      else if (names.some(name => name.includes(needle))) rank = 1;
      else if (normalise(role).includes(needle)) rank = 2;
      else return;
      const key = `${kind}:${item.id}`;
      const previous = matches.get(key);
      if (previous && (previous.rank < rank || (previous.rank === rank && previous.sceneId === sceneId))) return;
      const result = { kind, id: item.id, sceneId: item.sceneId, title, role, rank };
      if (kind === 'incident') result.date = item.date;
      if (item.evidence && item.evidence.reviewStatus !== 'verified') result.reviewStatus = item.evidence.reviewStatus;
      matches.set(key, result);
    }
    for (const person of people) {
      const terms = needle ? [...person.readings, ...reading.searchTerms(person.id, person.sceneId)] : [];
      add('person', person, person.display, terms, person.role);
    }
    for (const faction of factions) add(faction.kind, faction, faction.name, needle ? reading.factionTerms(faction.id) : []);
    for (const incident of incidents) {
      add('incident', incident, incident.title);
      if (!needle) continue;
      // An incident-only alias belongs to that record, not to the parent office.
      for (const p of incident.participants) {
        if (people.some(item => item.id === p.personId && item.sceneId === incident.sceneId
          && item.display === p.displayName)) continue;
        if (normalise(p.displayName).includes(needle)) {
          add('incident', incident, incident.title, [p.displayName], p.displayName);
        }
      }
    }
    for (const scene of scenes || []) {
      add('event', { id: scene.event, sceneId: scene.id }, scene.title);
    }
    return [...matches.values()].sort((a, b) => a.rank - b.rank
      || Number(b.sceneId === sceneId) - Number(a.sceneId === sceneId))
      .map(({ rank, ...result }) => result);
  }

  return { searchReading };
}));
