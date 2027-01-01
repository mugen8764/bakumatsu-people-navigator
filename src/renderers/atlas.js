(function atlasRenderer(root) {
  'use strict';
  const esc = root.BM_SEARCH.escapeHtml;
  const kindLabel = { person: '人物', faction: '勢力', field: '活動分野', incident: '事件', event: '主要事件' };
  const categories = { period: '期間関係', member: '所属', field: '活動分野', tie: '事件内の関係' };
  const legendLabels = { cooperation: '協力', conflict: '対立' };
  const arrow = { forward: ' → ', both: ' ↔ ', none: ' ― ' };
  const tone = edge => edge.involvement || root.BM_RENDER_RELATIONS.relationClass(
    edge.category === 'period' ? (edge.target.kind === 'person' ? edge.label : edge.detail) : '');
  const sample = (type, label) => `<span class="sample ${esc(type)}"><svg aria-hidden="true" viewBox="0 0 28 6"><line class="${esc(type)}" x1="1" y1="3" x2="27" y2="3"/></svg>${esc(label)}</span>`;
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

    const dated = (date, id) => /\d{4}/.test(date) ? esc(date) : scenes.get(id).year + '年　' + esc(date);

    function warning(ev) {
      return ev && ev.reviewStatus !== 'verified' ? `<small class="caution">${review(ev)}</small>` : '';
    }

    function evidence(ev, text = '出典を見る', supplement = '') {
      if (!ev) return '';
      const links = ev.sourceIds.map(id => {
        const s = data.sources[id];
        return `<li>${external(s.url, s.title)}${s.locator ? `<small>${esc(s.locator)}（${esc(s.contentCheckedAt)} 確認）</small>` : ''}</li>`;
      }).join('');
      return `<details class="evidence"><summary>${esc(text)} ${warning(ev)}</summary>
        <p>${review(ev)} · ${ev.sourceIds.length}件</p>
        ${links ? `<ul>${links}</ul>` : '<p>この項目に直接対応する出典は確認中です。</p>'}${supplement}</details>`;
    }

    function go(node, incidentId) {
      const via = incidentId && node.kind === 'person' ? ` data-via="${esc(incidentId)}"` : '';
      return `data-go="${esc(node.kind)}" data-id="${esc(node.id)}" data-when="${esc(node.sceneId)}"${via}`;
    }

    // Some incidents span years, or are indexed under a later scene.
    function years(date, sceneYear) {
      const recorded = [...new Set(date?.match(/\d{4}/g) || [])];
      return recorded.length > 1 ? recorded.join('〜') + '年'
        : recorded.length && Number(recorded[0]) !== sceneYear ? recorded[0] + '年' : '';
    }

    function introduction(center) {
      const text = center.intro || center.summary;
      if (center.id === 'satsuma') return text.split('後、')[0] + '。';
      // Keep the uncertainty about Yamanami's death with his biography.
      if (center.kind === 'person' && center.id === 'yamanami') return text;
      const sentences = text.match(/[^。]+。?/g);
      const count = ['incident', 'event'].includes(center.kind) ? 2 : 1;
      return sentences.slice(0, count).join('');
    }

    // The introduction describes a lifetime. Date later milestones using the
    // corresponding incident or period, with separate references for the date.
    const milestones = [
      ['日米和親条約', 'friendship-treaty-1854'], ['安政の大獄', 'ansei-purge'],
      ['和宮降嫁', 'kazunomiya-marriage'], ['禁門の変', 'kinmon-conflict'],
      ['横須賀製鉄所', 'yokosuka-1865'], ['薩長提携', 'satcho-agreement'],
      ['大政奉還', 'taisei-hokan'], ['王政復古', 'royal-restoration'],
      ['鳥羽・伏見', 'toba-fushimi-battle'], ['江戸開城', 'edo-castle-surrender'],
      ['会津戦争', 'aizu-siege']
    ].map(([word, id]) => {
      const { date, evidence } = data.incidents[id];
      return { word, dates: date.match(/\d{4}/g), evidence };
    });
    const war = data.factionRelations.find(r => r.label === '戊辰戦争');
    if (war) milestones.push({ word: war.label, dates: [data.scenes[war.start].year, data.scenes[war.end].year],
      evidence: war.evidence });
    function biography(center, year) {
      let text = introduction(center);
      const dates = [];
      if (center.kind === 'person') {
        for (const m of milestones) {
          if (!text.includes(m.word) || !m.dates || Number(m.dates.at(-1)) <= year) continue;
          const label = m.dates.join('〜') + '年';
          text = text.replace(m.word, m.word + '（' + label + '）');
          dates.push(evidence(m.evidence, m.word + 'の年の出典'));
        }
      }
      return { text, references: dates.join('') };
    }

    function render(state, view, perPage) {
      const { scene, center, people, factions, incidents, origin, focusIncident } = view;
      const incidentDate = edge => edge.incident?.date;
      // Keep the scene label for multi-year spans. A single dated incident can predate it.
      const startYear = date => date?.match(/^(\d{4})年(?!.*\d{4}年)/)?.[1];
      const otherYear = date => startYear(date) && Number(startYear(date)) !== scene.year;
      const portraits = new Map();

      function seal(node) {
        const person = node.kind === 'person' && byId.get(node.id);
        const portrait = person?.portrait;
        if (portrait) {
          portraits.set(node.id, portrait);
          return `<span class="portrait" aria-hidden="true"><span>${esc(node.title[0])}</span><img alt="" src="${esc(portrait.src)}"></span>`;
        }
        if (['incident', 'event'].includes(node.kind)) return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 6Q9 4 16 8Q23 4 29 6V26Q23 24 16 28Q9 24 3 26ZM16 8V28M7 12L12 13M7 17L12 18M20 13L25 12M20 18L25 17"/></svg>';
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
        const timeline = data.scenes;
        const index = timeline.indexOf(scenes.get(scene.id));
        return `<div class="rail">
          <div class="year">${scene.year}年<small>${esc(scene.era)} ${esc(scene.date)}</small></div>
          <div class="track"><div class="stepper">
            <button data-step="-1" aria-label="前の時点" ${!index ? 'disabled' : ''}>‹</button>
            <select id="scene" aria-label="選択時点">${timeline.map(s => choice(s.id, s.year + '年　' + (perPage === 4 ? s.date : s.title), scene.id)).join('')}</select>
            <button data-step="1" aria-label="次の時点" ${index === timeline.length - 1 ? 'disabled' : ''}>›</button>
          </div><input type="range" min="0" max="${timeline.length - 1}" value="${index}" id="scrub" aria-label="時点を動かす" aria-valuetext="${stamp(scene.id)}" ${timeline.length < 2 ? 'disabled' : ''}>
          <div class="ticks">${timeline.map((s,i) => `<button data-when="${s.id}" data-tick aria-current="${i === index}" title="${stamp(s.id)}" aria-label="${stamp(s.id)}">${s.year}</button>`).join('')}</div></div>
        </div>`;
      };

      function comparison() {
        const [early, late] = [points[state.early], points[2]];
        function column([sceneId, incidentId]) {
          const side = model.resolve({ kind: 'faction', id: 'satsuma', sceneId });
          const tie = side.edges.find(e => e.category === 'period' && e.target.id === 'choshu');
          const incident = side.incidents.find(i => i.id === incidentId);
          if (!tie || !incident) return '<section>この時点に比較できる記録はありません。</section>';
          return `<section><div class="year">${side.scene.year}年 <small>${esc(side.scene.era)}</small></div>
            <h3 class="${tone(tie)}"><span class="party">薩摩藩</span> <strong>${esc(tie.detail)}</strong> <span class="party">長州藩</span></h3>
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
      const guide = center.kind === 'event' || ['all', 'incident'].includes(state.filter) ? view.guide : [];
      function eventGuide() {
        if (!guide.length) return '';
        const [first, ...rest] = guide;
        const showAll = center.kind === 'event' || state.filter === 'incident' || state.view === 'list';
        const history = state.mode === 'history' && center.kind !== 'event';
        const button = i => `<button ${go(i)}>${history || center.kind === 'event' || otherYear(i.date) ? `<small>${esc(i.date)}</small>` : ''}${esc(i.title)} <span aria-hidden="true">›</span></button>`;
        return `<section class="event-guide" aria-labelledby="guideTitle">
          <div><h2 id="guideTitle">${history ? '各時点の事件' : '同じ時期の事件'}</h2></div>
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
        ${state.view === 'graph' && pages > 1 ? `<div class="pager"><button data-page="${(page+pages-1)%pages}" aria-label="前の関係">‹</button>${page+1} / ${pages}<button data-page="${(page+1)%pages}" aria-label="次の関係">›</button></div>` : `<span>${links.length}件</span>`}</div>`;
      const empty = guide.length ? '' : `<div class="empty">該当する記録はありません。${state.filter !== 'all' ? '<button data-reset>絞り込みを解除</button>' : ''}</div>`;
      const selected = view.edges[state.edge];
      function periodLabel(e) {
        if (state.mode === 'history' || e.category !== 'period') return e.detail;
        // Long-lived ties may be named after several successive developments.
        // Use only the earlier part of the registered label at the first stage.
        const early = {
          '交渉・条約': ['1854-treaty', '交渉'], '協力から対立': ['1858-ansei', '協力'],
          '勅許・公武合体': ['1862-bunkyu', '勅許'], '接近・提携': ['1866-satcho', '接近'],
          '鳥羽・伏見から会津戦争': ['1868-tohoku', '鳥羽・伏見'],
          '国書受領・条約交渉': ['1854-treaty', '国書受領'],
          '将軍家の継承競争と補佐': ['1862-bunkyu', '将軍家の継承競争'],
          '公武合体の婚姻': ['1862-bunkyu', '婚姻の申入れ']
        }[e.detail];
        return early && data.scenes.findIndex(s => s.id === e.sceneId) < data.scenes.findIndex(s => s.id === early[0]) ? early[1] : e.detail;
      }
      const edgeLabel = e => e.category === 'period' && (e.target.kind === 'faction' || e.detail === '公武合体の婚姻') && periodLabel(e) !== e.detail ? periodLabel(e) : e.label;
      const edgeDate = e => {
        if (e.startId && state.mode === 'history') {
          const from = scenes.get(e.startId).year;
          const to = scenes.get(e.endId)?.year;
          if (to && to !== from) return from + '〜' + to + '年';
        }
        return (years(incidentDate(e)) || (scenes.get(e.sceneId).year + '年'));
      };
      const edgeAction = (e, index) => `data-edge="${index}" aria-label="${esc(e.target.title + '・' + edgeLabel(e))}の根拠"`;
      const nodeAction = e => go(e.target, e.incidentId) + (e.involvement ? ` aria-label="${esc(e.target.title)}（${esc(e.label)}）を中心に"` : '');
      const edgeButton = e => `<button class="edge ${esc(tone(e))}" ${edgeAction(e, e.index)}
        aria-pressed="${e.index === state.edge}">${esc(edgeLabel(e))}<small>${esc(edgeDate(e))}</small></button>`;
      const nodeButton = e => `<button class="node" ${nodeAction(e)}><span class="seal">${seal(e.target)}</span><strong>${esc(e.target.title)}</strong></button>`;

      function graph() {
        const half = Math.ceil(shown.length / 2);
        // On the shorter mobile canvas below the guide, keep labels clear of the center.
        const roomy = perPage === 4 && shown.some(e => e.target.title.length > 6);
        const labelOffset = perPage === 4 && (roomy || !guide.length) ? .46 : .53;
        const across = y => perPage === 4 ? .56 : y === 50 && center.title.length > 6 ? .54 : .49;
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
        return `<div id="network" class="canvas ${perPage === 4 ? 'compact' : ''}${roomy ? ' roomy' : ''}">
          <svg class="lines" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>
          <button id="center" class="${center.title.length > 6 ? 'long' : ''}" data-center><span class="seal">${seal(center)}</span><strong>${esc(center.title)}</strong></button>
          ${positions.map(({ e,x,y }) => `<div class="pin" style="left:${x}%;top:${y}%">${nodeButton(e)}</div>
            <div class="pin" style="left:${50+(x-50)*across(y)}%;top:${50+(y-50)*labelOffset}%">${edgeButton(e)}</div>`).join('')}
          </div>`;
      }

      const list = () => `<div id="list"><h2>${esc(center.title)}の関係</h2>${links.map(e =>
        `<div class="entry">${nodeButton(e)}<div><small>${e.involvement ? sample(e.involvement, e.label) : categories[e.category]}　${incidentDate(e) ? esc(incidentDate(e)) : stamp(e.sceneId)}</small>
        <p>${esc(periodLabel(e))}</p></div>${edgeButton(e)}</div>`).join('')}</div>`;

      function roleLabel(e) {
        return `${sample(e.involvement, e.label)}${e.side ? ' ・ ' + esc(e.side) : ''}`;
      }

      function edgeDetail(e) {
        const date = e.startId ? stamp(e.startId) + (!e.endId || e.endId === e.startId ? '' : ' 〜 ' + stamp(e.endId)) : stamp(e.sceneId);
        const incident = e.incident;
        return `<button class="text" data-center>‹ ${esc(center.title)}の詳細へ</button>
          <div class="detail-body">${e.involvement ? roleLabel(e) : tag(categories[e.category])}<h2>${esc(periodLabel(e))}</h2>
          <p>${relation(e.from,e.to,e.direction)}</p>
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
        const person = center.kind === 'person' && byId.get(center.id);
        const subtitle = person ? '人物紹介　生涯 ' + person.born : kindLabel[center.kind];
        const { text: excerpt, references } = biography(center, scene.year);
        const rest = event && event.summary.slice(excerpt.length);
        const members = ['faction', 'field'].includes(center.kind)
          ? people.filter(p => p.factionId === center.id).slice(0, 3) : [];
        return `<div class="banner">${tag(subtitle)}<h2><span>${esc(center.title)}</span></h2></div>
          <div class="detail-body">
          <p class="intro">${esc(excerpt)}</p>
          ${center.introEvidence ? evidence(center.introEvidence, '紹介の出典', references) : ''}
          ${center.kind === 'event' ? evidence(center.evidence, '主要事件の出典') : ''}
          ${origin ? `<section class="origin"><h3>${esc(origin.to)}との関係</h3><small>${esc(incidentDate(origin))}</small>
            ${origin.from === center.title ? '' : `<p>事件での呼称　${esc(origin.from)}</p>`}
            ${roleLabel(origin)}${origin.detail === origin.label ? '' : `<p>${esc(origin.detail)}</p>`}
            ${evidence(origin.evidence, '事件との関係の出典')}</section>
            <h3>${scene.year}年の動向</h3>` : group ? `<h3>${scene.year}年の動向</h3>`
            : `<small>${esc(center.date || scene.year + '年　' + scene.era + ' ' + scene.date)}</small>`}
          ${group ? `<p>${group.kind === 'field' ? '活動分野' : '所属'}　${esc(group.name)}</p>` : ''}
          ${center.role ? `<p>${esc(center.role)}</p>` : ''}
          ${rest ? `<p>${esc(rest)}</p>` : ''}
          ${event ? evidence(center.evidence, '事件の出典') : ''}
          ${incidentPath()}
          ${center.turningPoint ? `<h3>この時点の転換点</h3><p>${esc(center.turningPoint)}</p>` : ''}
          ${focusIncident ?
            `<h3>この時点の転換点</h3><p>${esc(focusIncident.summary)}</p>
            <button class="primary" ${go(focusIncident)}>${esc(focusIncident.title)}を開く　›</button>${evidence(focusIncident.evidence, '事件の出典')}` : ''}
          ${center.introEvidence ? evidence(center.evidence, group ? '人物の動向の出典' : 'この時点の出典') : ''}
          ${peers.length ? '<h3>この時点の関係</h3>' + peers.map(e =>
            `<button class="link-row" data-edge="${view.edges.indexOf(e)}">${esc(e.target.title)}<span class="${tone(e)}">${esc(periodLabel(e))} ›</span></button>`).join('') : ''}
          ${members.length ? `<h3>${scene.year}年の人物</h3>${members.map(p =>
            `<button class="link-row member" ${go({ ...p, kind: 'person' })}>${esc(p.display)}<span>${esc(p.role)} ›</span></button>`).join('')}` : ''}
          ${event ? `<h3>事件での役割</h3>${view.edges.map((e,i) =>
            `<div class="link-row role-row">
              <button ${nodeAction(e)}>${esc(e.target.title)}</button>
              <button class="edge ${esc(e.involvement)}" ${edgeAction(e, i)}>${sample(e.involvement, e.label)}</button>
            </div>`).join('')}
            ${ties ? '<h3>事件内の関係</h3>' + ties : ''}` : ''}
          ${relevant.length ? `<h3>関わった事件</h3>
            ${relevant.map(incidentLink).join('')}` : ''}</div>`;
      }
      function majorIndex() {
        const chips = nodes => nodes.map(n => `<button ${go(n)}>${esc(n.title)} <span aria-hidden="true">›</span></button>`).join('');
        return `<div class="major-index" id="network"><button id="center" data-center>${esc(center.title)}の詳細へ</button>
          <h3>主要人物</h3><div class="event-links">${chips(view.actors)}</div>
          <h3>関係する勢力</h3><div class="event-links">${chips(view.groups)}</div></div>`;
      }
      const sceneNames = ['incident','event'].includes(center.kind) ? [] :
        scene.people.slice(0, 3).map(id => people.find(p => p.id === id)?.display).filter(Boolean);
      const dateLabel = center.date
        ? `<b>${dated(center.date, scene.id)}</b>${otherYear(center.date) ? `（${scene.year}年の時点に収録）` : ''}`
        : `<b>${scene.year}年</b> ${esc(scene.title)}`;
      const caption = `<div class="scene-title"><div>${dateLabel}</div>
        <small class="focus-name">${esc(center.title)}</small>
        ${sceneNames.length ? `<small>同時期の主要人物 ${esc(sceneNames.join('・'))}</small>` : ''}</div>`;
      const overview = center.kind === 'event';
      const content = overview ? majorIndex() : links.length ? (state.view === 'list' ? list() : graph()) :
        `<div id="${state.view === 'list' ? 'list' : 'network'}" class="no-lines"><button id="center" data-center>${esc(center.title)}の詳細へ</button>${empty}</div>`;
      return `<div class="layout"><section class="panel chart" aria-label="関係をたどる">${caption}${eventGuide()}${heading}
        ${content}${rail()}</section>
        <aside class="panel" tabindex="-1" id="detail" aria-label="詳細">${selected ? edgeDetail(selected) : detail()}</aside></div>
        ${credits()}`;
    }
    return { render, evidence, go, warning, stamp, years, introduction, dated };
  }
  root.BM_ATLAS_RENDERER = { createRenderer, kindLabel };
}(window));
