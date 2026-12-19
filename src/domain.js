(function exposeDomain(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BM_DOMAIN = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const eventPaths = [
    ['長州征討の前後をたどる', ['first-choshu-expedition', 'choshu_reform', 'satcho-agreement', 'second-choshu-war']],
    ['薩摩藩と英国の関係をたどる', ['namamugi-1862', 'satsuma-britain-1863', 'satsuma-mission-1865']],
    ['和親から通商までをたどる', ['friendship-treaty-1854', 'harris-arrival-1856', 'harris-audience-1857', 'commercial-treaty-1858']]
  ];

  function readingKanasFor(person, displayName) {
    if (!person || !displayName) return [];
    if (displayName === person.name) return person.kana ? [person.kana] : [];
    return [...new Set((person.nameReadings || [])
      .filter(item => item.name === displayName && item.evidence.reviewStatus === 'verified')
      .map(item => item.kana))];
  }

  function createDomain(data) {
    const personById = new Map(data.people.map(person => [person.id, person]));
    const sceneById = new Map(data.scenes.map((scene, index) => [scene.id, { ...scene, index }]));
    const eventScene = new Map(data.scenes.map((scene, index) => [scene.event, index]));
    const incidents = Object.values(data.incidents || {});

    const dateParts = incident => {
      const first = (incident.readingDate || incident.date).split('／')[0].replace(/(\d{4}[^]*?)\d{4}[^]*/, '$1');
      return [Number(first.match(/^(\d{4})年?/)?.[1] || sceneById.get(incident.sceneId).year),
        Number(first.match(/(\d+)(?:[〜～-]\d+)?月/)?.[1] || 0), Number(first.match(/(\d+)(?:[〜～-]\d+)?日/)?.[1] || 0)];
    };
    // Generated scenes are already in chronological order and omit the source order field.
    const orderedIncidents = incidents.map((incident, index) => {
      const scene = sceneById.get(incident.sceneId);
      return { incident, index, date: dateParts(incident), order: scene.order ?? scene.index };
    })
      .sort((a, b) => a.order - b.order
        || a.date[0] - b.date[0] || a.date[1] - b.date[1] || a.date[2] - b.date[2] || a.index - b.index)
      .map(item => item.incident);

    function incidentHistoryFor(personId) {
      return orderedIncidents.flatMap(incident => {
        const participant = incident.participants.find(item => item.personId === personId);
        return participant ? [{ incident, participant }] : [];
      });
    }

    function incidentNeighbors(id) {
      const index = orderedIncidents.findIndex(incident => incident.id === id);
      return index < 0 ? [] : [orderedIncidents[index - 1] || null, orderedIncidents[index + 1] || null];
    }

    function getIncident(id) {
      return incidents.find(incident => incident.id === id) || null;
    }

    function incidentsAt(sceneIndex) {
      return incidents.filter(incident => incident.sceneId === data.scenes[sceneIndex]?.id);
    }

    function incidentAt(state) {
      return incidentsAt(state.scene).find(incident => incident.id === state.selectedIncident) || null;
    }

    function guidePosition(steps, state) {
      const incident = incidentAt(state);
      const exact = incident ? steps.findIndex(([kind, id]) => kind === 'incident' && id === incident.id) : -1;
      if (exact >= 0) return exact;
      const sceneId = data.scenes[state.scene]?.id;
      const sceneStep = steps.findIndex(([kind, id]) => kind === 'scene' && id === sceneId);
      if (sceneStep >= 0) return sceneStep;
      return steps.findIndex(([kind, id]) => kind === 'incident' && getIncident(id)?.sceneId === sceneId);
    }

    function getPerson(id) {
      return personById.get(id);
    }

    function withinRange(person, sceneIndex) {
      return Boolean(person) && sceneIndex >= person.activeRange[0] && sceneIndex <= person.activeRange[1];
    }

    function statusAt(person, sceneIndex) {
      if (!withinRange(person, sceneIndex)) return null;
      for (let index = sceneIndex; index >= person.activeRange[0]; index -= 1) {
        const status = person.statuses[data.scenes[index].id];
        if (status) return { ...status, sceneIndex: index, faction: status.faction || person.defaultFaction };
      }
      return null;
    }

    function factionAt(person, sceneIndex) {
      return statusAt(person, sceneIndex)?.faction || person?.defaultFaction;
    }

    function turningPointAt(person, sceneIndex) {
      const point = person?.turningPoints?.find(item => item.toSceneId === data.scenes[sceneIndex]?.id);
      if (!point) return null;
      const fromScene = sceneById.get(point.fromSceneId);
      const toScene = sceneById.get(point.toSceneId);
      if (!fromScene || toScene.index !== fromScene.index + 1) return null;
      const beforeStatus = statusAt(person, fromScene.index);
      const afterStatus = statusAt(person, toScene.index);
      return beforeStatus && afterStatus ? { ...point, fromScene, toScene, beforeStatus, afterStatus } : null;
    }

    function officeTermsFor(role) {
      return Object.values(data.terms || {}).filter(term => term.kind === 'office' && role.includes(term.title));
    }

    function activePeople(sceneIndex) {
      return data.people.filter(person => statusAt(person, sceneIndex));
    }

    function personFactionNames(sceneIndex) {
      const activeNames = new Set(activePeople(sceneIndex).map(person => factionAt(person, sceneIndex)));
      return Object.keys(data.factions).filter(name => activeNames.has(name));
    }

    function activeFactionNames(sceneIndex) {
      return Object.keys(data.factionStates[data.scenes[sceneIndex].id] || {});
    }

    function laterNameAt(person, sceneIndex) {
      const current = statusAt(person, sceneIndex);
      if (!current || current.display === person.name) return null;
      const canonicalNameAppearsLater = Object.entries(person.statuses).some(([sceneId, status]) => {
        const futureScene = sceneById.get(sceneId);
        return futureScene && futureScene.index > sceneIndex && status.display === person.name;
      });
      return canonicalNameAppearsLater ? person.name : null;
    }

    function relationInRange(relation, first, last = first) {
      return relation.start <= last && relation.end >= first;
    }

    function activeRelations(sceneIndex, relationType = 'all') {
      return data.relations.filter(relation => relationInRange(relation, sceneIndex)
        && (relationType === 'all' || relation.type === relationType));
    }

    function relationsFor(personId, sceneIndex, relationType = 'all') {
      return activeRelations(sceneIndex, relationType).filter(relation => {
        if (relation.a !== personId && relation.b !== personId) return false;
        const otherId = relation.a === personId ? relation.b : relation.a;
        return Boolean(statusAt(getPerson(otherId), sceneIndex));
      });
    }

    function eventPeersFor(personId, sceneIndex) {
      const event = data.events[data.scenes[sceneIndex]?.event];
      if (!event?.people?.includes(personId)) return [];
      const directlyRelated = new Set(relationsFor(personId, sceneIndex, 'all').map(
        relation => (relation.a === personId ? relation.b : relation.a)
      ));
      return event.people
        .filter(id => id !== personId && !directlyRelated.has(id))
        .map(getPerson)
        .filter(person => statusAt(person, sceneIndex));
    }

    function eventPeerGroupsFor(personId, sceneIndex) {
      const directlyRelated = new Set(relationsFor(personId, sceneIndex, 'all').map(
        relation => (relation.a === personId ? relation.b : relation.a)
      ));
      const listed = new Set([personId, ...directlyRelated]);
      const group = (id, title, personIds) => {
        const people = [...new Set(personIds)]
          .filter(otherId => !listed.has(otherId))
          .map(getPerson)
          .filter(person => statusAt(person, sceneIndex));
        people.forEach(person => listed.add(person.id));
        return { id, title, people };
      };
      const groups = [];
      const eventId = data.scenes[sceneIndex]?.event;
      const event = data.events[eventId];
      if (event?.people?.includes(personId)) groups.push(group(eventId, event.title, event.people));
      incidentsAt(sceneIndex).forEach(incident => {
        const participantIds = incident.participants.map(item => item.personId);
        if (participantIds.includes(personId)) groups.push(group(incident.id, incident.title, participantIds));
      });
      return groups.filter(item => item.people.length);
    }

    function activeFactionRelations(sceneIndex) {
      return data.factionRelations.filter(relation => relationInRange(relation, sceneIndex));
    }

    function sceneChangesAt(sceneIndex) {
      const previousIndex = sceneIndex - 1;
      const changes = {
        isOrigin: previousIndex < 0,
        previousIndex,
        peopleEntered: [],
        peopleExited: [],
        peopleUpdated: [],
        relationsStarted: [],
        relationsEnded: [],
        factionRelationsStarted: [],
        factionRelationsEnded: []
      };
      if (changes.isOrigin) return changes;

      data.people.forEach(person => {
        const before = statusAt(person, previousIndex);
        const after = statusAt(person, sceneIndex);
        if (!before && after) {
          changes.peopleEntered.push({ person, after });
          return;
        }
        if (before && !after) {
          changes.peopleExited.push({ person, before });
          return;
        }
        if (!before || !after) return;
        const fields = ['display', 'faction', 'role'].filter(field => before[field] !== after[field]);
        if (fields.length) changes.peopleUpdated.push({ person, before, after, fields });
      });

      changes.relationsStarted = data.relations.filter(relation => relation.start === sceneIndex);
      changes.relationsEnded = data.relations.filter(relation => relation.end === previousIndex);
      changes.factionRelationsStarted = data.factionRelations.filter(relation => relation.start === sceneIndex);
      changes.factionRelationsEnded = data.factionRelations.filter(relation => relation.end === previousIndex);
      return changes;
    }

    function relationChangesFor(personId, sceneIndex, relationType = 'all') {
      const changes = sceneChangesAt(sceneIndex);
      const matches = relation => (relation.a === personId || relation.b === personId)
        && (relationType === 'all' || relation.type === relationType);
      return {
        isOrigin: changes.isOrigin,
        started: changes.relationsStarted.filter(matches),
        ended: changes.relationsEnded.filter(matches)
      };
    }

    function nearestSceneForPerson(person, sceneIndex) {
      if (withinRange(person, sceneIndex)) return sceneIndex;
      if (sceneIndex < person.activeRange[0]) return person.activeRange[0];
      return person.activeRange[1];
    }

    function nearestSceneForFaction(name, sceneIndex) {
      const indices = data.scenes
        .map((scene, index) => (data.factionStates[scene.id]?.[name] ? index : null))
        .filter(index => index !== null);
      if (!indices.length) return sceneIndex;
      return indices.reduce((best, index) => (
        Math.abs(index - sceneIndex) < Math.abs(best - sceneIndex) ? index : best
      ), indices[0]);
    }

    return {
      activeFactionNames,
      activeFactionRelations,
      activePeople,
      activeRelations,
      eventPeerGroupsFor,
      eventPeersFor,
      eventPaths,
      eventScene,
      factionAt,
      getPerson,
      incidentsAt,
      incidentHistoryFor,
      incidentNeighbors,
      getIncident,
      incidentAt,
      guidePosition,
      laterNameAt,
      nearestSceneForFaction,
      nearestSceneForPerson,
      personFactionNames,
      officeTermsFor,
      turningPointAt,
      relationChangesFor,
      relationInRange,
      relationsFor,
      sceneChangesAt,
      sceneById,
      statusAt,
      withinRange
    };
  }

  return { createDomain, readingKanasFor };
}));
