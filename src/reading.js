(function exposeReading(root, factory) {
  const common = typeof module === 'object' && module.exports;
  const api = factory(common ? require('./domain.js') : root.BM_DOMAIN);
  if (common) module.exports = api;
  else root.BM_READING = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, api => {
  'use strict';
  const { createDomain, readingKanasFor } = api;

  function createReading(data, factionIds) {
    const domain = createDomain(data);
    const names = new Map(Object.entries(factionIds).map(([name, id]) => [id, name]));
    const indexOf = id => domain.sceneById.get(id)?.index;
    const scenes = data.scenes.map(({ id, year, title, era, date }) => ({ id, year, title, era, date }));

    // The public projection is explicit even for a full history. Editorial notes
    // on evidence, free-text status fields and internal tie descriptions stay out.
    const evidence = ({ evidence: { sourceIds, reviewStatus } }) => ({ sourceIds: [...sourceIds], reviewStatus });
    const factionKind = name => data.factions[name].kind || 'faction';
    function yearOptions(year) {
      const exact = scenes.filter(s => s.year === year);
      return { scenes: exact, previous: exact.length ? null : scenes.findLast(s => s.year < year) || null };
    }

    // A name found only in a participant record must lead to that incident,
    // not to an office recorded for a different name in the parent scene.
    const incidentNames = new Map(data.people.map(p => [p.id, new Set()]));
    for (const item of Object.values(data.incidents)) {
      for (const p of item.participants) incidentNames.get(p.personId).add(p.displayName);
    }
    function searchTerms(personId, sceneId) {
      const person = domain.getPerson(personId);
      const at = indexOf(sceneId);
      if (!person || at == null || !domain.statusAt(person, at)) return [];
      const aliases = person.aliases.filter(name => !incidentNames.get(personId).has(name)
        || Object.values(person.statuses).some(s => s.display === name));
      return [person.name, person.kana, ...aliases, ...(person.laterNames || []),
        ...aliases.flatMap(name => readingKanasFor(person, name))];
    }

    const factionTerms = id => data.factions[names.get(id)]?.aliases || [];

    function affiliation(status) {
      if (factionKind(status.faction) === 'field') return 'field';
      if (status.factionRelation === 'origin') return 'origin';
      // Two records describe a departure without an explicit origin flag.
      // Keep the link without asserting continued membership or birth there.
      if (['脱藩して江戸へ', '薩摩脱藩者・桜田門外の襲撃に参加'].includes(status.role)) return 'related';
      return 'member';
    }

    function extract({ sceneId, mode = 'current', target }) {
      const at = indexOf(sceneId);
      const history = mode === 'history';
      const result = { people: [], factions: [], incidents: [], relations: [], factionRelations: [], scenes: [] };
      if (at == null || (!history && mode !== 'current')) return result;

      const first = history ? 0 : at;
      const last = history ? scenes.length - 1 : at;
      const personId = target?.kind === 'person' ? target.id : null;
      const incidentId = target?.kind === 'incident' ? target.id : null;
      const faction = ['faction', 'field'].includes(target?.kind) && names.get(target.id);
      if (target && !(personId && domain.getPerson(personId))
        && !(incidentId && domain.getIncident(incidentId))
        && !(faction && factionKind(faction) === target.kind)) return result;

      function period(records, id) {
        return records.filter(r => domain.relationInRange(r, first, last) && (!id || r.a === id || r.b === id))
          .map(r => ({ a: r.a, b: r.b, start: r.start, end: r.end, type: r.type, direction: r.direction,
            label: r.label, evidence: evidence(r) }));
      }
      if (!target || personId) result.relations = period(data.relations, personId);
      if (!target || faction) result.factionRelations = period(data.factionRelations, faction);

      for (let index = first; index <= last; index++) {
        const current = scenes[index];
        const source = data.scenes[index];
        const event = data.events[source.event];
        // The overview of the alliance uses later names. The main event's
        // description and its own sources describe the agreement without them.
        const useEvent = current.id === '1866-satcho';
        result.scenes.push({ ...current, event: source.event, people: event.people,
          factionIds: event.factions.map(name => factionIds[name]), evidence: evidence(event),
          summary: useEvent ? event.description : source.summary, summaryEvidence: evidence(useEvent ? event : source) });
        if (incidentId) continue;
        const present = new Set(domain.activeFactionNames(index));
        for (const person of domain.activePeople(index)) {
          const status = domain.statusAt(person, index);
          present.add(status.faction);
          if ((personId && person.id !== personId) || (faction && status.faction !== faction)) continue;
          result.people.push({ id: person.id, display: status.display, readings: readingKanasFor(person, status.display),
            role: status.role, sceneId: current.id, factionId: factionIds[status.faction],
            affiliation: affiliation(status), evidence: evidence(status),
            intro: person.oneLine, introEvidence: evidence(person) });
        }
        for (const r of domain.activeFactionRelations(index)) {
          present.add(r.a);
          present.add(r.b);
        }
        for (const name of present) {
          if (personId || (faction && faction !== name)) continue;
          const state = data.factionStates[current.id]?.[name];
          const focus = current.id === '1865-choshu' && factionIds[name] === 'choshu' && state?.evidence.reviewStatus === 'verified';
          result.factions.push({ id: factionIds[name], name, kind: factionKind(name), sceneId: current.id,
            turningPoint: focus ? state.goal : null, evidence: state ? evidence(state) : null,
            intro: data.factions[name].summary, introEvidence: evidence(data.factions[name]) });
        }
      }

      if (faction) return result;
      for (const item of Object.values(data.incidents)) {
        const index = indexOf(item.sceneId);
        if (index < first || index > last || (incidentId && item.id !== incidentId)) continue;
        if (personId && !item.participants.some(p => p.personId === personId)) continue;
        const { id, title, date, sceneId: parent, participants, relations } = item;
        result.incidents.push({ id, title, date, sceneId: parent, evidence: evidence(item), summary: item.summary,
          participants: participants.map(p => ({
            personId: p.personId, displayName: p.displayName, role: p.role,
            involvement: p.involvement, side: p.side, evidence: evidence(p)
          })),
          relations: relations.map(r => ({
            id: r.id, aPersonId: r.aPersonId, bPersonId: r.bPersonId,
            label: r.label, direction: r.direction, evidence: evidence(r)
          }))
        });
      }
      return result;
    }

    // Paths containing a scene-level event cannot be followed in the incident atlas.
    const paths = domain.eventPaths.map(([, ids]) => ids).filter(ids => ids.every(id => data.incidents[id]));
    function incidentPath(id, incidents) {
      const path = paths.find(ids => ids.includes(id)) || [];
      return path.map(key => incidents.find(i => i.id === key)).filter(Boolean);
    }
    return { scenes, extract, yearOptions, searchTerms, factionTerms, incidentPath };
  }
  return { createReading };
}));
