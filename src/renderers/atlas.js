(function atlasRenderer(root) {
  'use strict';
  const esc = root.BM_SEARCH.escapeHtml;
  const kindLabel = { person: '人物', faction: '勢力', field: '活動分野', incident: '事件' };
  const categories = { period: '期間関係', member: '所属', field: '活動分野', tie: '事件内の関係' };
  const legendLabels = { cooperation: '協力', conflict: '対立' };
  const arrow = { forward: ' → ', both: ' ↔ ', none: ' ― ' };
  const tone = edge => edge.involvement || root.BM_RENDER_RELATIONS.relationClass(
    edge.category === 'period' ? (edge.target.kind === 'person' ? edge.label : edge.detail) : '');
  const sample = (type, label) => `<span class="sample ${esc(type)}"><svg aria-hidden="true" viewBox="0 0 28 6"><line class="${esc(type)}" x1="1" y1="3" x2="27" y2="3"/></svg>${esc(label)}</span>`;
  const contextNote = '<small class="context-note">「背景」は現場にいたかどうかを示しません。</small>';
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
      const { scene, center, people, factions, incidents, origin, focusIncident } = view;
      const incidentDate = edge => edge.incident?.date;
      // Keep the scene label for multi-year spans. A single dated incident can predate it.
      const startYear = date => date?.match(/^(\d{4})年(?!.*\d{4}年)/)?.[1];
      const otherYear = date => startYear(date) && Number(startYear(date)) !== scene.year;
      function go(node, incidentId) {
        const via = incidentId && node.kind === 'person' ? ` data-via="${esc(incidentId)}"` : '';
        return `data-go="${esc(node.kind)}" data-id="${esc(node.id)}" data-when="${esc(node.sceneId)}"${via}`;
      }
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
        return `<button class="link-row" ${go({ ...i, kind: 'incident' })}>${otherYear(i.date) ? esc(startYear(i.date)) + '年　' : ''}${esc(i.title)}<span aria-hidden="true">›</span></button>`;
      }

      function incidentPath() {
        if (!view.path || view.path.length < 2) return '';
        return `<section class="incident-path"><h3>前後の事件</h3><ol>${view.path.map(i => {
          const label = esc(i.date.match(/^\d{4}年/)?.[0] || i.date) + '　' + esc(i.title);
          return i.id === center.id ? `<li aria-current="step">${label}</li>`
            : `<li><button class="link-row" data-path ${go(i)}>${label}<span aria-hidden="true">›</span></button></li>`;
        }).join('')}</ol></section>`;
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
      const guide = ['all', 'incident'].includes(state.filter) ? view.guide : [];
      function eventGuide() {
        if (!guide.length) return '';
        const [first, ...rest] = guide;
        const showAll = state.filter === 'incident' || state.view === 'list';
        const history = state.mode === 'history';
        const button = i => `<button ${go(i)}>${history || otherYear(i.date) ? `<small>${esc(i.date)}</small>` : ''}${esc(i.title)} <span aria-hidden="true">›</span></button>`;
        return `<section class="event-guide" aria-labelledby="guideTitle">
          <div><h2 id="guideTitle">${history ? '各時点の事件（上限まで）' : '同じ時期の事件'} <small>${guide.length}件</small></h2>
            <p>この欄は${esc(center.title)}の参加の有無を示しません。</p></div>
          <div class="event-links">${button(first)}
            ${!showAll && rest.length ? `<button id="moreEvents" aria-expanded="${state.expanded}">${state.expanded ? '閉じる' : 'ほか' + rest.length + '件'}</button>` : ''}
            ${showAll || state.expanded ? rest.map(button).join('') : ''}</div></section>`;
      }
      const pages = Math.max(1, Math.ceil(links.length / perPage));
      const page = Math.min(state.page, pages - 1);
      const shown = links.slice(page * perPage, (page + 1) * perPage);
      const types = new Map();
      const general = new Set();
      for (const edge of links) {
        const type = tone(edge);
        if (type === 'organization' || type === 'personal') {
          general.add(edge.category === 'member' || edge.category === 'field' ? edge.label : '関係');
          types.set('personal', [...general].join('・'));
        } else types.set(type, edge.involvement ? edge.label : legendLabels[type]);
      }
      const heading = !links.length ? '' : `<div class="graph-head">
        <div class="legend">${[...types].map(([type, label]) => sample(type, label)).join('')}</div>
        ${state.view === 'graph' && pages > 1 ? `<div class="pager"><button data-page="${(page+pages-1)%pages}" aria-label="前の関係">‹</button>${page+1} / ${pages}<button data-page="${(page+1)%pages}" aria-label="次の関係">›</button></div>` : `<span>${links.length}件</span>`}</div>
        ${types.has('context') ? contextNote : ''}`;
      const empty = guide.length ? '' : `<div class="empty">該当する記録はありません。${state.filter !== 'all' ? '<button data-reset>絞り込みを解除</button>' : ''}</div>`;
      const selected = view.edges[state.edge];
      const edgeAction = (e, index) => `data-edge="${index}" aria-label="${esc(e.target.title + '・' + e.label)}の根拠"`;
      const nodeAction = e => go(e.target, e.incidentId) + (e.involvement ? ` aria-label="${esc(e.target.title)}（${esc(e.label)}）を中心に"` : '');
      const edgeButton = e => `<button class="edge ${esc(tone(e))}" ${edgeAction(e, e.index)}
        aria-pressed="${e.index === state.edge}">${esc(e.label)}<small>${esc(startYear(incidentDate(e)) || scenes.get(e.sceneId).year)}年</small></button>`;
      const nodeButton = e => `<button class="node" ${nodeAction(e)}><span class="seal">${seal(e.target)}</span><strong>${esc(e.target.title)}</strong></button>`;

      function graph() {
        const half = Math.ceil(shown.length / 2);
        // On the shorter mobile canvas below the guide, keep labels clear of the center.
        const labelOffset = perPage === 4 && !guide.length ? .46 : .53;
        const positions = shown.map((e,i) => {
          const left = i < half;
          const count = left ? half : shown.length - half;
          const j = left ? i : i - half;
          const y = perPage === 4 ? (j ? 86 : 14) : count === 1 ? 50 : 17 + j * 66 / (count-1);
          const dx = perPage === 4 ? 34 : y === 50 ? 37 : 32;
          return { e, x: 50 + (left ? -dx : dx), y };
        });
        const lines = positions.map(({ e,x,y }) =>
          `<line class="${esc(tone(e))}" x1="50" y1="50" x2="${x}" y2="${y}" vector-effect="non-scaling-stroke"/>`).join('');
        return `<div id="network" class="canvas ${perPage === 4 ? 'compact' : ''}">
          <svg class="lines" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>
          <button id="center" class="${center.title.length > 6 ? 'long' : ''}" data-center><span class="seal">${seal(center)}</span><strong>${esc(center.title)}</strong></button>
          ${positions.map(({ e,x,y }) => `<div class="pin" style="left:${x}%;top:${y}%">${nodeButton(e)}</div>
            <div class="pin" style="left:${50+(x-50)*.56}%;top:${50+(y-50)*labelOffset}%">${edgeButton(e)}</div>`).join('')}
          </div>`;
      }

      const list = () => `<div id="list"><h2>${esc(center.title)}の関係</h2>${links.map(e =>
        `<div class="entry">${nodeButton(e)}<div><small>${e.involvement ? sample(e.involvement, e.label) : categories[e.category]}　${incidentDate(e) ? esc(incidentDate(e)) : stamp(e.sceneId)}</small>
        <p>${esc(e.detail)}</p></div>${edgeButton(e)}</div>`).join('')}</div>`;

      function roleLabel(e) {
        return `${sample(e.involvement, e.label)}${e.side ? ' ・ ' + esc(e.side) : ''}`;
      }

      function edgeDetail(e) {
        const date = e.startId ? stamp(e.startId) + (e.endId === e.startId ? '' : ' 〜 ' + (e.endId ? stamp(e.endId) : '閲覧上限までの記録')) : stamp(e.sceneId);
        const incident = e.incident;
        return `<button class="text" data-center>‹ ${esc(center.title)}の詳細へ</button>
          <div class="detail-body">${e.involvement ? roleLabel(e) : tag(categories[e.category])}<h2>${esc(e.detail)}</h2>
          <p>${relation(e.from,e.to,e.direction)}</p>
          ${e.involvement === 'context' ? contextNote : ''}
          ${incident ? `<small>${esc(incident.date)}</small><p>${esc(incident.title)}</p>` : `<small>${date}</small>`}
          ${evidence(e.evidence, e.involvement ? '事件との関係の出典' : '出典を見る')}<button class="primary" ${go(e.target, e.incidentId)}>${esc(e.target.title)}を中心に</button></div>`;
      }

      function detail() {
        const event = incidents.find(i => center.kind === 'incident' && i.id === center.id);
        const group = factions.find(f => f.id === center.factionId);
        const name = id => event.participants.find(p => p.personId === id).displayName;
        const peers = view.edges.filter(e => e.category === 'period' && e.sceneId === scene.id);
        const relevant = center.kind === 'person' ? incidents.filter(i => i.participants.some(p => p.personId === center.id)) : [];
        const ties = event ? event.relations.map(r => `<article><b>${relation(name(r.aPersonId),name(r.bPersonId),r.direction)}</b>
          <p>${esc(r.label)}</p>${evidence(r.evidence, '関係の出典')}</article>`).join('') : '';
        return `<div class="banner">${tag(kindLabel[center.kind])}<h2><span>${esc(center.title)}</span></h2></div>
          <div class="detail-body">
          ${origin ? `<section class="origin"><h3>${esc(origin.to)}との関係</h3><small>${esc(incidentDate(origin))}</small>
            ${roleLabel(origin)}${origin.detail === origin.label ? '' : `<p>${esc(origin.detail)}</p>`}
            ${origin.involvement === 'context' ? contextNote : ''}
            ${evidence(origin.evidence, '事件との関係の出典')}</section>
            <h3>${scene.year}年の動向</h3>` : `<small>${esc(center.date || scene.year + '年　' + scene.era)}</small>`}
          ${group ? `<p>${group.kind === 'field' ? '活動分野' : '所属'}　${esc(group.name)}</p>` : ''}
          ${center.role ? `<p>${esc(center.role)}</p>` : ''}
          ${center.summary ? `<p>${esc(center.summary)}</p>` : ''}
          ${incidentPath()}
          ${center.turningPoint ? `<h3>この時点の転換点</h3><p>${esc(center.turningPoint)}</p>` : ''}
          ${focusIncident ?
            `<h3>この時点の転換点</h3><p>${esc(focusIncident.summary)}</p>
            <button class="primary" ${go(focusIncident)}>${esc(focusIncident.title)}を開く　›</button>${evidence(focusIncident.evidence, '事件の出典')}` : ''}
          ${evidence(center.evidence, event ? '事件の出典' : origin ? '人物の動向の出典' : 'この時点の出典')}
          ${peers.length ? '<h3>この時点の関係</h3>' + peers.map(e =>
            `<button class="link-row" data-edge="${view.edges.indexOf(e)}">${esc(e.target.title)}<span class="${tone(e)}">${esc(e.detail)} ›</span></button>`).join('') : ''}
          ${event ? `<h3>事件での役割</h3>${view.edges.map((e,i) =>
            `<div class="link-row role-row">
              <button ${nodeAction(e)}>${esc(e.target.title)}</button>
              <button class="edge ${esc(e.involvement)}" ${edgeAction(e, i)}>${sample(e.involvement, e.label)}</button>
            </div>`).join('')}
            ${ties ? '<h3>事件内の関係</h3>' + ties : ''}` : ''}
          ${relevant.length ? `<h3>関わった事件</h3>
            ${relevant.map(incidentLink).join('')}` : ''}</div>`;
      }
      const sceneNames = center.kind === 'incident' ? [] :
        scene.people.slice(0, 3).map(id => people.find(p => p.id === id)?.display).filter(Boolean);
      const dateLabel = center.date
        ? `<b>${esc(center.date)}</b>${otherYear(center.date) ? `（${scene.year}年の時点に収録）` : ''}`
        : `<b>${scene.year}年</b> ${esc(scene.title)}`;
      const caption = `<div class="scene-title"><div>${dateLabel}</div>
        <small class="focus-name">中心　${esc(center.title)}</small>
        ${sceneNames.length ? `<small>同時期の主要人物 ${esc(sceneNames.join('・'))}</small>` : ''}</div>`;
      const hint = links.length ? '<p class="hint"><b>名前</b>で中心を移動　<b>線のラベル</b>で関係と出典を開く</p>' : '';
      const content = links.length ? (state.view === 'list' ? list() : graph()) :
        `<div id="${state.view === 'list' ? 'list' : 'network'}" class="no-lines"><button id="center" data-center>${esc(center.title)}の詳細へ</button>${empty}</div>`;
      return `<div class="layout"><section class="panel chart" aria-label="関係をたどる">${caption}${hint}${eventGuide()}${heading}
        ${content}${rail()}</section>
        <aside class="panel" tabindex="-1" id="detail" aria-label="詳細">${selected ? edgeDetail(selected) : detail()}</aside></div>
        ${credits()}`;
    }
    return { render };
  }
  root.BM_ATLAS_RENDERER = { createRenderer, kindLabel };
}(window));
