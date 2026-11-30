(function exposeRouter(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BM_ROUTER = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  function safeGet(storage, key) {
    try {
      return storage?.getItem(key) || null;
    } catch {
      return null;
    }
  }

  function safeSet(storage, key, value) {
    try {
      storage?.setItem(key, value);
    } catch {
    }
  }

  function hashParams(location) {
    return new URLSearchParams(String(location?.hash || '').replace(/^#/, ''));
  }

  function sceneIndex(sceneById, sceneId) {
    return sceneById.get(sceneId)?.index;
  }

  function linkedFaction(domain, hash, incident) {
    if (hash.has('faction')) return hash.get('faction');
    if (!incident || (hash.has('scene') && hash.get('scene') !== incident.sceneId)) return;
    const personId = hash.get('person') || incident.participants[0].personId;
    if (!incident.participants.some(item => item.personId === personId)) return;
    const scene = sceneIndex(domain.sceneById, incident.sceneId);
    const faction = domain.statusAt(domain.getPerson(personId), scene)?.faction;
    if (domain.activeFactionNames(scene).includes(faction)) return faction;
  }

  function readInitialRoute(data, domain, environment) {
    const { location, storage } = environment;
    const hash = hashParams(location);
    const storedScene = safeGet(storage, 'bm.scene');
    const hasHash = [...hash.keys()].length > 0;
    const eventId = hasHash ? (hash.get('event') || '') : (safeGet(storage, 'bm.event') || '');
    const incident = Object.hasOwn(data.incidents || {}, eventId) ? data.incidents[eventId] : null;
    const personFromLink = hash.has('person') || Boolean(hasHash && incident);
    const selectedPerson = hash.get('person') || (hasHash && incident ? incident.participants[0].personId : safeGet(storage, 'bm.person')) || 'abe';
    const storedChoice = personFromLink ? null : safeGet(storage, 'bm.preferredPerson');
    return {
      scene: sceneIndex(domain.sceneById, hash.get('scene') || incident?.sceneId || storedScene) ?? 0,
      view: hash.get('view') || (hasHash && incident ? 'events' : safeGet(storage, 'bm.view')) || 'people',
      selectedPerson,
      preferredPerson: hash.get('preferred') || storedChoice || selectedPerson,
      selectedIncident: eventId,
      guide: hash.get('guide'),
      selectedFaction: linkedFaction(domain, hash, hasHash && incident) || safeGet(storage, 'bm.faction') || '幕府',
      selectedPlace: (hasHash ? hash.get('place') : safeGet(storage, 'bm.place')) || ''
    };
  }

  function readHashRoute(domain, location) {
    const hash = hashParams(location);
    const route = {};
    route.guide = hash.get('guide');
    if (hash.has('scene')) route.scene = sceneIndex(domain.sceneById, hash.get('scene'));
    if (hash.has('view')) route.view = hash.get('view');
    if (hash.has('person')) route.selectedPerson = hash.get('person');
    route.selectedPlace = hash.get('place') || '';
    route.selectedIncident = hash.get('event') || '';
    const incident = domain.getIncident(route.selectedIncident);
    route.selectedFaction = linkedFaction(domain, hash, incident);
    if (incident) {
      if (!hash.has('scene')) route.scene = sceneIndex(domain.sceneById, incident.sceneId);
      if (!hash.has('person')) route.selectedPerson = incident.participants[0].personId;
      if (!hash.has('view')) route.view = 'events';
    }
    if (hash.has('preferred') || route.selectedPerson !== undefined) {
      route.preferredPerson = hash.get('preferred') || route.selectedPerson;
    }
    return route;
  }

  function writeRoute(state, scene, environment, options = {}) {
    const { history, location, storage } = environment;
    const query = new URLSearchParams({ scene: scene.id, view: state.view });
    if (state.selectedPerson) query.set('person', state.selectedPerson);
    const preferredPerson = state.preferredPerson || state.selectedPerson;
    if (preferredPerson && preferredPerson !== state.selectedPerson) query.set('preferred', preferredPerson);
    if (state.selectedFaction) query.set('faction', state.selectedFaction);
    if (state.selectedPlace) query.set('place', state.selectedPlace);
    if (state.selectedIncident) query.set('event', state.selectedIncident);
    if (state.guide === 'shinsengumi') query.set('guide', state.guide);
    const url = `${location.pathname}${location.search}#${query}`;
    const currentUrl = `${location.pathname}${location.search}${location.hash || ''}`;
    try {
      if (options.historyMode === 'push' && currentUrl !== url) history?.pushState(null, '', url);
      else history?.replaceState(null, '', url);
    } catch {
    }
    safeSet(storage, 'bm.scene', scene.id);
    safeSet(storage, 'bm.view', state.view);
    safeSet(storage, 'bm.person', state.selectedPerson);
    safeSet(storage, 'bm.preferredPerson', preferredPerson);
    safeSet(storage, 'bm.faction', state.selectedFaction);
    safeSet(storage, 'bm.place', state.selectedPlace);
    safeSet(storage, 'bm.event', state.selectedIncident || '');
  }

  return { readHashRoute, readInitialRoute, writeRoute };
}));
