(function atlasRenderer(root) {
  'use strict';
  const esc = root.BM_SEARCH.escapeHtml;
  const kindLabel = { person: '人物', faction: '勢力', field: '活動分野', incident: '事件' };
  const categories = { period: '期間関係', member: '所属', field: '活動分野', role: '事件での関与',
    context: '事件の背景', related: '同時点の事件', tie: '事件内の関係' };
  const arrow = { forward: ' → ', both: ' ↔ ', none: ' ― ' };
  const tone = edge => root.BM_RENDER_RELATIONS.relationClass(
    edge.category === 'period' ? (edge.target.kind === 'person' ? edge.label : edge.detail) : '');
  const go = node => `data-go="${esc(node.kind)}" data-id="${esc(node.id)}" data-when="${esc(node.sceneId)}"`;
  const tag = value => `<span class="tag">${esc(value)}</span>`;
  const review = ev => ({ verified: '出典確認済み', needs_review: '出典校正中', disputed: '諸説あり' })[ev?.reviewStatus] || '記録なし';
  const relation = (a, b, direction) => esc(a + (arrow[direction] || ' ・ ') + b);
  const external = (url, label) => `<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(label)} ↗</a>`;

  function createRenderer(data, model) {
    const byId = new Map(data.people.map(p => [p.id, p]));
    const scenes = new Map(data.scenes.map(s => [s.id, s]));
    const points = [
      ['1863-aug18', 'august18-coup'], ['1864-kinmon', 'kinmon-conflict'], ['1866-satcho', 'satcho-agreement']
    ];
    const stamp = id => {
      const scene = scenes.get(id);
      return `${scene.year}年　${esc(scene.title)}`;
    };

    function render(state, view, perPage) {
      const { scene, center, people, factions, incidents } = view;
      const restricted = state.limitId !== data.scenes.at(-1).id;
      const allowed = id => data.scenes.indexOf(scenes.get(id)) <= data.scenes.indexOf(scenes.get(state.limitId));
      const portraits = new Map();

      function evidence(ev, text = '出典を見る') {
        if (!ev) return '<p class="muted">この時点の個別の記録はありません。</p>';
        const links = ev.sourceIds.map((id, index) => {
          const s = data.sources[id];
          // Catalogue titles and locators can themselves name later events.
          const name = restricted ? `資料 ${index + 1}　${new URL(s.url).hostname}` : s.title;
          return `<li>${external(s.url, name)}${!restricted && s.locator ? `<small>${esc(s.locator)}（${esc(s.contentCheckedAt)} 確認）</small>` : ''}</li>`;
        }).join('');
        return `<details class="evidence"><summary>${esc(text)} <small>${review(ev)} · ${ev.sourceIds.length}件</small></summary>
          ${links ? `<p>外部資料には後の時期の記述もあります。</p><ul>${links}</ul>` : '<p>この項目に直接対応する出典は確認中です。</p>'}</details>`;
      }

      function seal(node) {
        const person = node.kind === 'person' && byId.get(node.id);
        const portrait = person?.portrait;
        // These catalogue records identify a sitter by another name. The
        // manuscript, dating and rights notes remain available in full.
        const alias = portrait && restricted && person.name !== node.title;
        if (portrait && (!alias || ['saigo', 'kido', 'kawaji'].includes(node.id))) {
          portraits.set(node.id, alias ? { ...portrait, alt: node.title + 'の史料肖像',
            identityNote: portrait.identityNote.replaceAll(person.name, '〔資料上の名は非表示〕') } : portrait);
          return `<span class="portrait" aria-hidden="true"><span>${esc(node.title[0])}</span><img alt="" src="${esc(portrait.src)}"></span>`;
        }
        if (node.kind === 'incident') return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 6Q9 4 16 8Q23 4 29 6V26Q23 24 16 28Q9 24 3 26ZM16 8V28M7 12L12 13M7 17L12 18M20 13L25 12M20 18L25 17"/></svg>';
        const short = node.kind === 'person' ? node.title[0] : data.factions[node.title]?.short;
        return `<span aria-hidden="true">${esc(short || node.title[0])}</span>`;
      }

      function credits() {
        if (!portraits.size) return '';
        return `<details class="credits"><summary>史料肖像の出典・利用条件（${portraits.size}点）</summary>
          <p>各肖像はこの時点の姿を示すとは限りません。</p>${[...portraits].map(([, p]) =>
            `<section><h3>${esc(p.alt)}</h3><p>${esc(p.credit)} ${esc(p.originalSource)}</p>
              <p>${esc(p.dateNote)} ${esc(p.identityNote)}</p><p>${esc(p.rightsNote)}</p>
              ${external(data.sources[p.sourceId].url, '原資料')}　${external(data.sources[p.rightsSourceId].url, '利用条件')}</section>`
          ).join('')}</details>`;
      }

      function incidentLink(i) {
        return `<button class="link-row" ${go({ ...i, kind: 'incident' })}>${esc(i.title)}<span aria-hidden="true">›</span></button>`;
      }

      const choice = (value, label, selected) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`;
      const rail = () => {
        const permitted = data.scenes.filter(s => allowed(s.id));
        const index = permitted.indexOf(scenes.get(scene.id));
        return `<div class="rail">
          <div class="year">${scene.year}年<small>${esc(scene.era)} ${esc(scene.date)}</small></div>
          <div class="track"><div class="stepper">
            <button data-step="-1" aria-label="前の時点" ${!index ? 'disabled' : ''}>‹</button>
            <select id="scene" aria-label="選択時点">${permitted.map(s => choice(s.id, s.year + '年　' + (perPage === 4 ? s.era + ' ' + s.date : s.title), scene.id)).join('')}</select>
            <button data-step="1" aria-label="次の時点" ${index === permitted.length - 1 ? 'disabled' : ''}>›</button>
          </div><input type="range" min="0" max="${permitted.length - 1}" value="${index}" id="scrub" aria-label="時点を動かす" aria-valuetext="${stamp(scene.id)}" ${permitted.length < 2 ? 'disabled' : ''}>
          <div class="ticks">${permitted.map((s,i) => `<button data-when="${s.id}" data-tick aria-current="${i === index}" title="${stamp(s.id)}" aria-label="${stamp(s.id)}">${s.year}</button>`).join('')}</div></div>
        </div>`;
      };

      function comparison() {
        const [early, late] = [points[state.early], points[2]];
        function column([sceneId, incidentId]) {
          if (!allowed(sceneId)) return `<section class="locked"><h3>${scenes.get(sceneId).year}年は閲覧上限の先です</h3>
            <button class="primary" data-advance="${sceneId}">上限を${scenes.get(sceneId).year}年まで進める</button></section>`;
          const side = model.resolve({ kind: 'faction', id: 'satsuma', sceneId, limitId: state.limitId });
          const tie = side.edges.find(e => e.category === 'period' && e.target.id === 'choshu');
          const incident = side.incidents.find(i => i.id === incidentId);
          if (!tie || !incident) return '<section>この時点に比較できる記録はありません。</section>';
          return `<section><div class="year">${side.scene.year}年 <small>${esc(side.scene.era)}</small></div>
            <h3 class="${tone(tie)}">薩摩藩 <span>${esc(tie.detail)}</span> 長州藩</h3>
            <h4>${esc(incident.title)}</h4><small>${esc(incident.date)}</small>
            <p>${esc(incident.summary)}</p>${evidence(tie.evidence, '期間関係の出典') + evidence(incident.evidence, '事件の出典')}
            <button class="primary" ${go({ kind: 'faction', id: 'satsuma', sceneId })}>${side.scene.year}年の図へ</button></section>`;
        }
        return `<section id="comparison" class="panel"><h2>薩摩藩と長州藩の関係</h2>
          <label>比較する時点 <select id="earlier">${points.slice(0,2).map(([id],i) => choice(i, scenes.get(id).year + '年', state.early)).join('')}</select></label>
          <div class="columns">${column(early) + column(late)}</div></section>`;
      }
      if (state.view === 'compare') return comparison();

      const links = view.edges.map((edge, index) => ({ ...edge, index }))
        .filter(e => state.filter === 'all' || e.target.kind === state.filter);
      // Keep a route to an event on the first smaller diagram, too.
      const related = links.findIndex(e => e.category === 'related');
      if (perPage === 4 && related >= perPage) links.splice(perPage - 1, 0, ...links.splice(related, 1));
      const pages = Math.max(1, Math.ceil(links.length / perPage));
      const page = Math.min(state.page, pages - 1);
      const shown = links.slice(page * perPage, (page + 1) * perPage);
      const heading = `<div class="graph-head"><div class="legend"><span>所属・関与</span><span>協力</span><span>対立</span></div>
        ${state.view === 'graph' && pages > 1 ? `<div class="pager"><button data-page="${(page+pages-1)%pages}" aria-label="前の関係">‹</button>${page+1} / ${pages}<button data-page="${(page+1)%pages}" aria-label="次の関係">›</button></div>` : `<span>${links.length}件</span>`}</div>`;
      const empty = `<div class="empty">該当する記録はありません。${state.filter !== 'all' ? '<button data-reset>絞り込みを解除</button>' : ''}</div>`;
      const selected = view.edges[state.edge];
      const edgeButton = e => `<button class="edge ${tone(e)}" data-edge="${e.index}" aria-pressed="${e.index === state.edge}"
        aria-label="${esc(e.target.title + '・' + e.label)}の根拠">${esc(e.label)}<small>${scenes.get(e.sceneId).year}年</small></button>`;
      const nodeButton = e => `<button class="node" ${go(e.target)}><span class="seal">${seal(e.target)}</span><strong>${esc(e.target.title)}</strong></button>`;

      function graph() {
        const half = Math.ceil(shown.length / 2);
        const positions = shown.map((e,i) => {
          const left = i < half;
          const count = left ? half : shown.length - half;
          const j = left ? i : i - half;
          const y = perPage === 4 ? (j ? 86 : 14) : count === 1 ? 50 : 17 + j * 66 / (count-1);
          const dx = perPage === 4 ? 34 : y === 50 ? 37 : 32;
          return { e, x: 50 + (left ? -dx : dx), y };
        });
        const lines = positions.map(({ e,x,y }) =>
          `<line class="${tone(e)}" x1="50" y1="50" x2="${x}" y2="${y}" vector-effect="non-scaling-stroke"/>`).join('');
        return `<div id="network" class="canvas ${perPage === 4 ? 'compact' : ''}">
          <svg class="lines" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>
          <button id="center" class="${center.title.length > 6 ? 'long' : ''}" data-center><span class="seal">${seal(center)}</span><strong>${esc(center.title)}</strong></button>
          ${positions.map(({ e,x,y }) => `<div class="pin" style="left:${x}%;top:${y}%">${nodeButton(e)}</div>
            <div class="pin" style="left:${50+(x-50)*.56}%;top:${50+(y-50)*(perPage === 4 ? .46 : .53)}%">${edgeButton(e)}</div>`).join('')}
          ${!links.length ? empty : ''}</div>`;
      }

      const list = () => `<div id="list"><h2>${esc(center.title)}の関係</h2>${links.map(e =>
        `<div class="entry">${nodeButton(e)}<div><small>${categories[e.category]}　${stamp(e.sceneId)}</small>
        <p>${esc(e.detail)}</p></div>${edgeButton(e)}</div>`).join('') || empty}</div>`;

      function edgeDetail(e) {
        const date = e.startId ? stamp(e.startId) + (e.endId === e.startId ? '' : ' 〜 ' + (e.endId ? stamp(e.endId) : '閲覧上限までの記録')) : stamp(e.sceneId);
        const incident = e.incidentId && data.incidents[e.incidentId];
        return `<button class="text" data-center>‹ ${esc(center.title)}の詳細へ</button>
          <div class="detail-body">${tag(categories[e.category])}<h2>${esc(e.detail)}</h2>
          <p>${e.from ? relation(e.from,e.to,e.direction) : esc(e.target.title)}</p>
          ${e.side ? `<p>${esc(e.label)} ・ ${esc(e.side)}</p>` : ''}
          <small>${date}</small>${incident ? `<p>${esc(incident.title)}　${esc(incident.date)}</p>` : ''}
          ${evidence(e.evidence)}<button class="primary" ${go(e.target)}>${esc(e.target.title)}を中心に</button></div>`;
      }

      function detail() {
        const event = incidents.find(i => center.kind === 'incident' && i.id === center.id);
        const group = factions.find(f => f.id === center.factionId);
        const name = id => event.participants.find(p => p.personId === id).displayName;
        const peers = view.edges.filter(e => e.category === 'period' && e.sceneId === scene.id);
        const focusIncident = incidents.find(i => scene.title.includes(i.title) && i.summary) || incidents.find(i => i.summary);
        const relevant = event ? [] : center.kind === 'person' ? incidents.filter(i => i.participants.some(p => p.personId === center.id))
          : incidents.filter(i => view.edges.some(e => e.incidentId === i.id));
        const ties = event ? event.relations.map(r => `<article><b>${relation(name(r.aPersonId),name(r.bPersonId),r.direction)}</b>
          <p>${esc(r.label)}</p>${evidence(r.evidence, '関係の出典')}</article>`).join('') : '';
        return `<div class="banner">${tag(kindLabel[center.kind])}<h2>${esc(center.title)}</h2></div>
          <div class="detail-body"><small>${esc(center.date || scene.year + '年　' + scene.era)}</small>
          ${group ? `<p>${group.kind === 'field' ? '活動分野' : '所属'}　${esc(group.name)}</p>` : ''}
          ${center.role ? `<p>${esc(center.role)}</p>` : ''}
          ${center.summary ? `<p>${esc(center.summary)}</p>` : ''}
          ${center.kind === 'faction' && focusIncident && relevant.includes(focusIncident) ?
            `<h3>この時点の転換点</h3><p>${esc(focusIncident.summary)}</p>
            <button class="primary" ${go({ ...focusIncident, kind: 'incident' })}>${esc(focusIncident.title)}を開く　›</button>${evidence(focusIncident.evidence, '事件の出典')}` : ''}
          ${evidence(center.evidence, event ? '事件の出典' : 'この時点の出典')}
          ${peers.length ? '<h3>この時点の関係</h3>' + peers.map(e =>
            `<button class="link-row" data-edge="${view.edges.indexOf(e)}">${esc(e.target.title)}<span class="${tone(e)}">${esc(e.detail)} ›</span></button>`).join('') : ''}
          ${event ? `<h3>事件での役割</h3>${view.edges.map((e,i) =>
            `<button class="link-row" data-edge="${i}">${esc(e.target.title)}<span>${esc(e.label)} ›</span></button>`).join('')}
            ${ties ? '<h3>事件内の関係</h3>' + ties : ''}` : ''}
          ${relevant.length ? `<h3>${center.kind === 'person' ? '関わった事件' : '同じ時点の事件'}</h3>
            ${relevant.map(incidentLink).join('')}` : ''}</div>`;
      }
      const title = scene.people.slice(0, 3).map(id => people.find(p => p.id === id)?.display).filter(Boolean);
      const caption = `<div class="scene-title"><div><b>${scene.year}年</b> ${esc(scene.title)}</div><small>主要人物　${esc(title.join(' ・ '))}</small></div>`;
      return `<div class="layout"><section class="panel chart" aria-label="関係をたどる">${caption}${heading}
        ${state.view === 'list' ? list() : graph()}${rail()}</section>
        <aside class="panel" tabindex="-1" id="detail" aria-label="詳細">${selected ? edgeDetail(selected) : detail()}</aside></div>
        ${credits()}`;
    }
    return { render };
  }
  root.BM_ATLAS_RENDERER = { createRenderer, kindLabel };
}(window));
