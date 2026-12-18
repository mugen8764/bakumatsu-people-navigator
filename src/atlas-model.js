(function exposeAtlasModel(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BM_ATLAS_MODEL = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const personNode = ({ id, sceneId, display: title, factionId, role, evidence }) =>
    ({ kind: 'person', id, sceneId, title, factionId, role, evidence });
  const factionNode = ({ kind, id, sceneId, name: title, evidence }) => ({ kind, id, sceneId, title, evidence });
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
      sceneId: incident.sceneId, incidentId: incident.id, evidence: p.evidence,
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
          incidentId: incident.id, evidence: r.evidence, direction: r.direction,
          from: a.displayName, to: b.displayName
        });
      }
    }
    return edges;
  }

  function createAtlasModel(reading, factionIds) {
    function resolve({ sceneId, limitId, mode = 'current', kind, id }) {
      // Only the history projection contains the complete, permitted scene index.
      const history = reading.extract({ sceneId, limitId, mode: 'history' });
      const scope = mode === 'history' ? history : reading.extract({ sceneId, limitId, mode });
      const current = item => item.sceneId === sceneId;
      const scene = scope.scenes.find(s => s.id === sceneId);
      const people = scope.people.filter(current);
      const factions = scope.factions.filter(current);
      const incidents = scope.incidents.filter(current);
      const center = [
        ...people.map(personNode), ...factions.map(factionNode), ...incidents.map(incidentNode)
      ].find(node => node.kind === kind && node.id === id) || null;
      const result = { scene, people, factions, incidents, center, edges: [] };
      if (!center) return result;
      if (kind === 'incident') {
        const incident = incidents.find(item => item.id === id);
        result.edges = incident.participants.map(p => roleEdge(incident, p, participantNode(p, sceneId)));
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
        const endpoint = value => personal
          ? personNode(scope.people.find(p => p.id === value && p.sceneId === when))
          : factionNode(scope.factions.find(f => f.id === factionIds[value] && f.sceneId === when));
        const a = endpoint(r.a);
        const b = endpoint(r.b);
        edges.push({
          target: a.id === id ? b : a, category: 'period', sceneId: when,
          startId: history.scenes[r.start].id, endId: history.scenes[r.end]?.id ?? null,
          label: r.type || (r.label && r.label.length <= 5 ? r.label : '勢力関係'),
          detail: r.label || '関係名は閲覧上限により非表示', evidence: r.evidence,
          direction: r.direction || 'none', from: a.title, to: b.title
        });
      }

      // Coalesce repeated projections of a status, preserving name, role and evidence changes.
      const seen = new Set();
      const members = scope.people.filter(p => personal ? p.id === id : p.factionId === id);
      members.sort((a, b) => Number(current(b)) - Number(current(a)) || order.get(b.sceneId) - order.get(a.sceneId));
      for (const p of members) {
        const key = JSON.stringify([p.id, p.display, p.factionId, p.role, p.evidence]);
        if (seen.has(key)) continue;
        seen.add(key);
        const group = scope.factions.find(f => f.id === p.factionId && f.sceneId === p.sceneId);
        const field = group.kind === 'field';
        const label = field ? '活動分野' : '所属';
        edges.push({
          target: personal ? factionNode(group) : personNode(p),
          category: field ? 'field' : 'member', label, detail: p.role || label,
          sceneId: p.sceneId, evidence: p.evidence, from: p.display, to: group.name
        });
      }

      if (personal) edges.push(...personIncidents(scope.incidents, id));
      else if (kind === 'faction') {
        for (const incident of scope.incidents) {
          const parent = history.scenes[order.get(incident.sceneId)];
          if (!parent.factionIds.includes(id)) continue;
          edges.push({
            target: incidentNode(incident), category: 'related', label: '同時点',
            detail: '同じ時点の事件（この勢力の参加を示す線ではありません）',
            sceneId: incident.sceneId, incidentId: incident.id, evidence: incident.evidence
          });
        }
      }

      // Surface direct ties, main actors and events named by the scene before the full list.
      function priority(edge) {
        if (edge.category === 'period') return 0;
        if (edge.category === 'related') return scene.title.includes(edge.target.title) ? 2 : 3;
        if (!personal && !scene.people.includes(edge.target.id)) return 4;
        return 1;
      }
      edges.sort((a, b) => Number(current(b)) - Number(current(a))
        || order.get(b.sceneId) - order.get(a.sceneId) || priority(a) - priority(b));
      return result;
    }
    return { resolve };
  }

  return { createAtlasModel };
}));
