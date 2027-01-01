(function exposeState(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BM_ATLAS_STATE = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  function createAtlasState(data, factions, model) {
    const { scenes, incidents } = data;
    const kinds = ['person', 'incident', 'faction', 'field', 'event'];
    const groups = new Map(Object.entries(factions).map(([name, id]) => [id, data.factions[name].kind || 'faction']));
    const people = new Set(data.people.map(p => p.id));
    const initial = { sceneId: '1864-kinmon', kind: 'faction', id: 'satsuma', view: 'graph' };
    const oneOf = (value, options) => options.includes(value) ? value : options[0];
    const number = (value, min, max, fallback) => Number.isInteger(value) && value >= min && value <= max ? value : fallback;

    function selection(input) {
      const { kind, id } = input;
      const incident = kind === 'incident' && Object.hasOwn(incidents, id) && incidents[id];
      const major = kind === 'event' && scenes.find(s => s.event === id);
      const requested = scenes.find(s => s.id === input.sceneId);
      const validEntity = (kind === 'person' && people.has(id)) || (groups.has(id) && groups.get(id) === kind);
      // A missing date can be reconstructed from a valid target. An explicit
      // date always wins, even if an old link carries an unrelated target.
      const fallbackId = !requested && validEntity && model.defaultScene(kind, id, initial.sceneId);
      const scene = requested || major || scenes.find(s => s.id === incident?.sceneId)
        || scenes.find(s => s.id === fallbackId) || scenes.find(s => s.id === initial.sceneId);
      let target = { kind: 'event', id: scene.event };
      if (validEntity || (incident && incident.sceneId === scene.id)) target = { kind, id };
      else if (!kind && scene.id === initial.sceneId && input.view !== 'map') target = { kind: initial.kind, id: initial.id };
      const via = target.kind === 'person' && Object.hasOwn(incidents, input.via) && incidents[input.via];
      return { ...target, sceneId: scene.id,
        via: via && via.sceneId === scene.id && via.participants.some(p => p.personId === id) ? via.id : null };
    }

    // Copy only the map position. A trip through the chart can change dates,
    // targets and filters, but cannot replace this with a comparison column.
    function position(input) {
      return { ...selection(input),
        place: Object.hasOwn(data.places, input.place) ? input.place : '',
        speed: input.speed === 2 ? 2 : 1,
        remaining: input.remaining > 0 && input.remaining <= 1 && Number.isFinite(input.remaining) ? input.remaining : 1 };
    }

    function restore(input) {
      const saved = input || initial;
      const view = oneOf(saved.view, ['graph', 'list', 'map', 'compare']);
      return { ...position(saved), view, mode: oneOf(saved.mode, ['current', 'history']),
        filter: oneOf(saved.filter, ['all', 'person', 'incident', 'faction', 'field']),
        early: saved.early === 0 ? 0 : 1, page: number(saved.page, 0, 10000, 0),
        // The retired limit changed the ordering and number of edges.
        edge: Object.hasOwn(saved, 'limitId') ? -1 : number(saved.edge, 0, 10000, -1), depth: number(saved.depth, 0, 1000000, 0),
        expanded: saved.expanded === true, returnMap: view !== 'map' && saved.returnMap ? position(saved.returnMap) : null };
    }

    function fromHash(hash) {
      const params = new URLSearchParams(hash.replace(/^#/, ''));
      let kind = kinds.find(key => params.has(key));
      let id = kind && params.get(kind);
      if (kind === 'event' && Object.hasOwn(incidents, id)) kind = 'incident';
      if (kind === 'faction' && Object.hasOwn(factions, id)) {
        id = factions[id];
        kind = groups.get(id);
      }
      return restore({ sceneId: params.get('scene'), view: params.get('view'), kind, id,
        mode: params.get('mode'), filter: params.get('filter'), via: params.get('via'),
        place: params.get('place'), speed: Number(params.get('speed')), early: params.get('early') === '0' ? 0 : 1 });
    }

    function toHash(state) {
      const params = new URLSearchParams({ scene: state.sceneId, view: state.view,
        [state.kind]: state.id, mode: state.mode, filter: state.filter });
      if (state.via) params.set('via', state.via);
      if (state.view === 'compare') params.set('early', state.early);
      if (state.view === 'map') {
        if (state.place) params.set('place', state.place);
        if (state.speed === 2) params.set('speed', 2);
      }
      return params.toString();
    }

    return { fromHash, toHash, restore, position };
  }
  return { createAtlasState };
}));
