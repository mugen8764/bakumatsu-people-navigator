(function exposeAtlasModel(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BM_ATLAS_MODEL = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  // Editorial selections backed by the incident summaries. Sharing a scene
  // (or being listed in its guide) does not establish involvement.
  const turningPoints = new Map([
    ['friendship-treaty-1854', ['bakufu']],
    ['commercial-treaty-1858', ['bakufu', 'imperial-court']],
    ['namamugi-1862', ['satsuma']],
    ['satsuma-britain-1863', ['satsuma']],
    ['august18-coup', ['choshu', 'satsuma', 'aizu']],
    ['ikedaya', ['shinsengumi']],
    ['kinmon-conflict', ['choshu', 'satsuma', 'aizu']],
    ['satsuma-mission-1865', ['satsuma']],
    ['satcho-agreement', ['choshu', 'satsuma']],
    ['edo-castle-surrender', ['former-bakufu', 'new-government']]
  ]);

  // A period can cover developments in more than one scene. Keep its full
  // label and endpoints, and give the current detail its own wording.
  const phases = new Map([
    ['交渉・条約', ['1854-treaty', '交渉']], ['協力から対立', ['1858-ansei', '協力']],
    ['勅許・公武合体', ['1862-bunkyu', '勅許問題']], ['接近・提携', ['1866-satcho', '接近']],
    ['鳥羽・伏見から会津戦争', ['1868-tohoku', '鳥羽・伏見']],
    ['国書受領・条約交渉', ['1854-treaty', '国書受領']],
    ['将軍家の継承競争と補佐', ['1862-bunkyu', '将軍家の継承競争']],
    ['公武合体の婚姻', ['1862-bunkyu', '婚姻の申入れ']]
  ]);
  // The January period includes ties named for the subsequent Edo surrender
  // negotiations or the Koyo Chinbutai. Date the episode separately.
  const edoEpisodes = new Set(['江戸開城の事前交渉', '駿府会談', '徳川家への寛典嘆願', '甲陽鎮撫隊から流山へ']);

  const affiliationLabels = { field: '活動分野', origin: '出身藩', related: '関連する藩', member: '所属' };
  const personNode = ({ id, sceneId, display: title, factionId, affiliation, role, evidence, intro, introEvidence }) =>
    ({ kind: 'person', id, sceneId, title, factionId, affiliation, role, evidence, intro, introEvidence });
  const factionNode = ({ kind, id, sceneId, name: title, evidence, turningPoint, intro, introEvidence }) =>
    ({ kind, id, sceneId, title, evidence, turningPoint, intro, introEvidence });
  const incidentNode = ({ id, sceneId, title, date, summary, evidence }) =>
    ({ kind: 'incident', id, sceneId, title, date, summary, evidence });
  const participantNode = (p, sceneId) => ({
    kind: 'person', id: p.personId, sceneId, title: p.displayName, role: p.role, evidence: p.evidence
  });

  function roleEdge(incident, p, target) {
    const label = { onsite: '現場', decision: '意思決定', context: '背景' }[p.involvement];
    return {
      target, category: p.involvement === 'context' ? 'context' : 'role',
      label, detail: p.role || label, involvement: p.involvement, side: p.side,
      sceneId: incident.sceneId, incidentId: incident.id, incident: incidentNode(incident), evidence: p.evidence,
      from: p.displayName, to: incident.title
    };
  }

  function personIncidents(incidents, id) {
    const edges = [];
    for (const incident of incidents) {
      const participant = key => incident.participants.find(p => p.personId === key);
      const self = participant(id);
      if (!self) continue;
      edges.push(roleEdge(incident, self, incidentNode(incident)));
      for (const r of incident.relations) {
        if (r.aPersonId !== id && r.bPersonId !== id) continue;
        // Keep the registered direction even when the viewer selected endpoint B.
        const a = participant(r.aPersonId);
        const b = participant(r.bPersonId);
        edges.push({
          target: participantNode(a === self ? b : a, incident.sceneId),
          category: 'tie', label: '事件内', detail: r.label, sceneId: incident.sceneId,
          incidentId: incident.id, incident: incidentNode(incident), evidence: r.evidence, direction: r.direction,
          from: a.displayName, to: b.displayName
        });
      }
    }
    return edges;
  }

  function createAtlasModel(reading, factionIds) {
    // Keep the complete date index separate from the current set of edges.
    const history = reading.extract({ sceneId: reading.scenes[0].id, mode: 'history' });
    function defaultScene(kind, id, preferred) {
      const records = kind === 'person' ? history.people : history.factions;
      const candidates = records.filter(item => item.id === id);
      return (candidates.find(item => item.sceneId === preferred) || candidates[0])?.sceneId;
    }

    function resolve({ sceneId, mode = 'current', kind, id, via }) {
      const scope = mode === 'history' ? history : reading.extract({ sceneId, mode });
      const current = item => item.sceneId === sceneId;
      const scene = scope.scenes.find(s => s.id === sceneId);
      const people = scope.people.filter(current);
      const factions = scope.factions.filter(current);
      const incidents = scope.incidents.filter(current);
      const center = [
        ...(scene ? [{ kind: 'event', id: scene.event, sceneId, title: scene.title,
          summary: scene.summary, evidence: scene.summaryEvidence }] : []),
        ...people.map(personNode), ...factions.map(factionNode), ...incidents.map(incidentNode)
      ].find(node => node.kind === kind && node.id === id) || null;
      const result = { scene, people, factions, incidents, center, edges: [], guide: [], origin: null };
      if (!center) return result;
      if (kind === 'event') {
        // A major event is an index. No participation edges can be inferred from it.
        result.guide = incidents.map(incidentNode);
        result.actors = scene.people.map(key => people.find(p => p.id === key)).filter(Boolean).map(personNode);
        result.groups = factions.filter(f => scene.factionIds.includes(f.id)).map(factionNode);
        return result;
      }
      if (kind === 'incident') {
        const incident = incidents.find(item => item.id === id);
        result.edges = incident.participants.map(p => roleEdge(incident, p, participantNode(p, sceneId)));
        result.path = reading.incidentPath(id, history.incidents).map(incidentNode);
        return result;
      }

      const order = new Map(history.scenes.map((s, i) => [s.id, i]));
      const selected = order.get(sceneId);
      const personal = kind === 'person';
      const periods = personal ? scope.relations : scope.factionRelations;
      const edges = result.edges;
      for (const r of periods) {
        const key = personal ? id : center.title;
        if (r.a !== key && r.b !== key) continue;
        // Use the selected scene inside the period, otherwise its nearest recorded end.
        const index = Math.max(r.start, Math.min(selected, r.end ?? selected));
        const when = history.scenes[index].id;
        // An episode within the period has its own date. Use that date for
        // both names and links without changing the period or selected scene.
        const episodeId = personal && edoEpisodes.has(r.label) ? '1868-edo' : null;
        const endpoint = value => personal
          ? personNode(history.people.find(p => p.id === value && p.sceneId === (episodeId || when)))
          : factionNode(scope.factions.find(f => f.id === factionIds[value] && f.sceneId === when));
        const a = endpoint(r.a);
        const b = endpoint(r.b);
        const phase = phases.get(r.label);
        const pointLabel = phase && index < order.get(phase[0]) ? phase[1] : r.label;
        edges.push({
          target: a.id === id ? b : a, category: 'period', sceneId: when,
          startId: history.scenes[r.start].id, endId: history.scenes[r.end]?.id ?? null,
          label: r.type || (r.label && r.label.length <= 5 ? r.label : '勢力関係'),
          detail: r.label, pointLabel, episodeId, evidence: r.evidence,
          direction: r.direction || 'none', from: a.title, to: b.title
        });
      }

      // Coalesce repeated projections of a status, preserving name, role and evidence changes.
      const seen = new Set();
      const members = scope.people.filter(p => personal ? p.id === id : p.factionId === id);
      members.sort((a, b) => Number(current(b)) - Number(current(a)) || order.get(b.sceneId) - order.get(a.sceneId));
      for (const p of members) {
        const key = JSON.stringify([p.id, p.display, p.factionId, p.affiliation, p.role, p.evidence]);
        if (seen.has(key)) continue;
        seen.add(key);
        const group = scope.factions.find(f => f.id === p.factionId && f.sceneId === p.sceneId);
        const label = affiliationLabels[p.affiliation];
        edges.push({
          target: personal ? factionNode(group) : personNode(p),
          category: p.affiliation, label, detail: p.role || label,
          sceneId: p.sceneId, evidence: p.evidence, from: p.display, to: group.name
        });
      }

      const byScene = (a, b) => Number(current(b)) - Number(current(a)) || order.get(b.sceneId) - order.get(a.sceneId);
      if (personal) {
        const incidentEdges = personIncidents(scope.incidents, id);
        edges.push(...incidentEdges);
        // Re-resolve the participant at the selected scene, never a person-to-person tie.
        result.origin = incidentEdges.find(e => current(e) && e.involvement && e.incidentId === via) || null;
      } else if (kind === 'faction') {
        const focus = incidents.find(i => turningPoints.get(i.id)?.includes(id)
          && i.summary && i.evidence.reviewStatus === 'verified');
        result.focusIncident = focus ? incidentNode(focus) : null;
        // The parent scene is an index, not evidence of participation in its incidents.
        const parent = i => history.scenes[order.get(i.sceneId)];
        const named = i => parent(i).title.includes(i.title);
        result.guide = scope.incidents.filter(i => parent(i).factionIds.includes(id) || i.title.startsWith(center.title + 'の'))
          .sort((a, b) => byScene(a, b) || Number(named(b)) - Number(named(a)))
          .map(incidentNode);
      }

      // Surface direct ties and main actors before the full list.
      function priority(edge) {
        if (edge.category === 'period') return 0;
        if (!personal && !scene.people.includes(edge.target.id)) return 2;
        return 1;
      }
      edges.sort((a, b) => byScene(a, b) || priority(a) - priority(b));
      return result;
    }
    return { resolve, defaultScene };
  }

  return { createAtlasModel, affiliationLabels };
}));
