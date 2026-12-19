(function exposeReading(root, factory) {
  const common = typeof module === 'object' && module.exports;
  const api = factory(common ? require('./domain.js') : root.BM_DOMAIN);
  if (common) module.exports = api;
  else root.BM_READING = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, api => {
  'use strict';
  const { createDomain, readingKanasFor } = api;

  // A parent scene groups records for navigation. Some dates include later outcomes.
  const readableFrom = new Map([
    ['mito-coastal-defense-1853', '1854-treaty'],
    ['ansei-purge', '1860-sakurada'],
    ['satsuma-britain-1863', '1864-kinmon'],
    ['tenguto-uprising-westward', '1865-choshu']
  ]);
  const checkedSummaries = new Set(['august18-coup', 'ikedaya', 'kinmon-conflict', 'satcho-agreement',
    'harris-arrival-1856', 'harris-audience-1857', 'satsuma-mission-1865', 'kameyama-shachu-procurement',
    'ansei-purge', 'edo-castle-surrender', 'commercial-treaty-1858', 'friendship-treaty-1854',
    'namamugi-1862', 'satsuma-britain-1863']);
  // Other status roles may be prose or report later appointments.
  const checkedRoles = new Set([
    '薩摩藩国父', '薩摩藩軍賦役', '薩摩藩御側役', '薩摩藩家老', '薩摩藩士', '薩摩藩士・禁門の変従軍者',
    '京都潜伏・但馬へ逃走', '京都守護職', '新選組局長', '新選組副長', '新選組隊士', '外国奉行退任後',
    '英国派遣の視察員', '駐日米国総領事・条約改定全権委員',
    '老中', '外国奉行', '勘定奉行', '天皇', '14代将軍', '禁裏御守衛総督・摂海防禦指揮', '長州藩士', '会津藩主'
  ]);
  const laterLabels = new Map([
    ['国書受領・条約交渉', '1854-treaty'],
    ['将軍家の継承競争と補佐', '1862-bunkyu'], ['公武合体の婚姻', '1862-bunkyu'],
    ['王政復古の政変', '1868-toba'], ['辞官・納地処分', '1868-toba'], ['徳川処分・軍事対立', '1868-toba'],
    ['江戸開城の事前交渉', '1868-edo'], ['駿府会談', '1868-edo'], ['徳川家への寛典嘆願', '1868-edo'],
    ['小千谷で会談、合意に至らず', '1868-tohoku'], ['海道軍をともに指揮', '1868-tohoku'],
    ['協力から対立', '1860-sakurada'], ['勅許・公武合体', '1862-bunkyu'],
    ['接近・提携', '1866-satcho'], ['政権返上から排除', '1868-toba'],
    ['鳥羽・伏見から会津戦争', '1868-tohoku'], ['甲陽鎮撫隊から流山へ', '1868-edo'],
    ['東北から箱館へ', '1869-hakodate']
  ]);

  function createReading(data, factionIds) {
    const domain = createDomain(data);
    const names = new Map(Object.entries(factionIds).map(([name, id]) => [id, name]));
    const indexOf = id => domain.sceneById.get(id)?.index;
    const scene = ({ id, year, title, era, date }) => ({ id, year, title, era, date });
    const scenes = data.scenes.map(scene);
    const evidence = item => {
      const { sourceIds, reviewStatus } = item.evidence;
      return { sourceIds: [...sourceIds], reviewStatus };
    };

    function yearOptions(year, limitId) {
      const limit = indexOf(limitId);
      const allowed = scenes.filter((s, i) => i <= limit && s.year <= year);
      const exact = allowed.filter(s => s.year === year);
      return { scenes: exact, previous: exact.length ? null : allowed.at(-1) || null };
    }

    // Matching keys never become labels. Only use identities already established
    // in the available records, e.g. the mission roster and the Edo petitions.
    function searchTerms(personId, sceneId, limitId) {
      const person = domain.getPerson(personId);
      const at = indexOf(sceneId);
      const limit = indexOf(limitId);
      if (!person || at == null || limit == null || at > limit || !domain.statusAt(person, at)) return [];
      if (limit === scenes.length - 1) {
        return [person.name, person.kana, ...person.aliases, ...(person.laterNames || []),
          ...person.aliases.flatMap(name => readingKanasFor(person, name))];
      }
      if (['godai-tomoatsu', 'harris', 'perry'].includes(personId)) return [person.name, person.kana];
      if (personId === 'kazunomiya') return [person.name, person.kana, '和宮'];
      return [];
    }

    // Only these first sentences were reviewed independently of the rest.
    // Keep dates, participants, and ties in the same reading window as the prose.
    function readableIncident(item, allowed) {
      if (item.id === 'friendship-treaty-1854' && !allowed('1858-ansei')) {
        return { ...item, summary: item.summary.split('。')[0] + '。',
          evidence: { ...item.evidence, sourceIds: item.evidence.sourceIds.filter(id => id !== 'mofa_treaty_1858') } };
      }
      if (item.id === 'namamugi-1862' && !allowed('1863-joi')) {
        return { ...item, summary: item.summary.split('。')[0] + '。' };
      }
      if (item.id === 'kameyama-shachu-procurement' && !allowed('1866-satcho')) {
        const founder = item.participants.find(p => p.personId === 'ryoma');
        return { ...item, title: '亀山社中の結成', date: scenes[indexOf(item.sceneId)].year + '年',
          summary: item.summary.split('。')[0] + '。', participants: [founder], relations: [],
          evidence: { ...item.evidence, sourceIds: item.evidence.sourceIds.filter(id => founder.evidence.sourceIds.includes(id)) } };
      }
      return item;
    }

    function extract({ sceneId, limitId, mode = 'current', target }) {
      const at = indexOf(sceneId);
      const limit = indexOf(limitId);
      const history = mode === 'history';
      const restricted = limit !== scenes.length - 1;
      const result = { people: [], factions: [], incidents: [], relations: [], factionRelations: [], scenes: [] };
      if (at == null || limit == null || at > limit || (!history && mode !== 'current')) return result;

      const first = history ? 0 : at;
      const last = history ? limit : at;
      const personId = target?.kind === 'person' ? target.id : null;
      const incidentId = target?.kind === 'incident' ? target.id : null;
      const faction = ['faction', 'field'].includes(target?.kind) && names.get(target.id);
      const factionKind = name => data.factions[name].kind || 'faction';
      if (target && !(personId && domain.getPerson(personId))
        && !(incidentId && domain.getIncident(incidentId))
        && !(faction && factionKind(faction) === target.kind)) return result;
      const allowed = id => !id || indexOf(id) <= limit;

      function period(records, id) {
        return records.filter(r => domain.relationInRange(r, first, last) && (!id || r.a === id || r.b === id))
          .map(r => {
            if (!restricted) return r;
            const { a, b, start, end, type, direction } = r;
            return { a, b, start, end: end <= limit ? end : null, type, direction,
              label: allowed(laterLabels.get(r.label)) ? r.label : null, evidence: evidence(r) };
          });
      }
      if (!target || personId) result.relations = period(data.relations, personId);
      if (!target || faction) result.factionRelations = period(data.factionRelations, faction);

      for (let index = first; index <= last; index++) {
        const current = scenes[index];
        const event = data.events[data.scenes[index].event];
        result.scenes.push({ ...current, people: event.people, factionIds: event.factions.map(name => factionIds[name]),
          evidence: evidence(event) });
        if (incidentId) continue;
        const present = new Set(domain.activeFactionNames(index));
        for (const person of domain.activePeople(index)) {
          const status = domain.statusAt(person, index);
          present.add(status.faction);
          if ((personId && person.id !== personId) || (faction && status.faction !== faction)) continue;
          const { display, role } = status;
          result.people.push({ id: person.id, display, readings: readingKanasFor(person, display),
            role: !restricted || checkedRoles.has(role) ? role : null,
            sceneId: current.id, factionId: factionIds[status.faction], evidence: evidence(status) });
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
            turningPoint: focus ? state.goal : null,
            evidence: state ? evidence(state) : null });
        }
      }

      if (faction) return result;
      for (const source of Object.values(data.incidents)) {
        const index = indexOf(source.sceneId);
        if (index < first || index > last || !allowed(readableFrom.get(source.id))) continue;
        if (incidentId && source.id !== incidentId) continue;
        const item = readableIncident(source, allowed);
        if (personId && !item.participants.some(p => p.personId === personId)) continue;
        const { id, title, date, sceneId: parent, participants, relations } = item;
        result.incidents.push({ id, title, date, sceneId: parent, evidence: evidence(item),
          summary: !restricted || checkedSummaries.has(id) ? item.summary : null,
          participants: participants.map(p => ({
            personId: p.personId, displayName: p.displayName,
            role: id === 'first-choshu-expedition' && p.personId === 'takasugi'
              && !allowed('1865-choshu') ? null : p.role,
            involvement: p.involvement, side: p.side, evidence: evidence(p)
          })),
          relations: relations.map(r => restricted ? {
            id: r.id, aPersonId: r.aPersonId, bPersonId: r.bPersonId,
            label: r.label, direction: r.direction, evidence: evidence(r)
          } : r)
        });
      }
      return result;
    }

    // Paths containing a scene-level event cannot be followed in the incident atlas.
    const paths = domain.eventPaths.map(([, ids]) => ids).filter(ids => ids.every(id => data.incidents[id]));
    function incidentPath(id, permitted) {
      const path = paths.find(ids => ids.includes(id)) || [];
      return path.map(key => permitted.find(i => i.id === key)).filter(Boolean);
    }
    return { extract, yearOptions, searchTerms, incidentPath };
  }
  return { createReading };
}));
