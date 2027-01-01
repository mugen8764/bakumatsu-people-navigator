(function exposeAtlasMap(root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BM_ATLAS_MAP = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, root => {
  'use strict';

  // Emphasize only places already identified as settings in the event or
  // place records. All other references stay related places, in no route order.
  const settings = {
    blackships: ['uraga'], treaty1854: ['yokohama'], sakurada: ['edo'], bunkyu: ['namamugi'],
    joi1863: ['shimonoseki', 'kagoshima'], aug18: ['kyoto'], kinmon: ['kyoto', 'shimonoseki'],
    satcho: ['kyoto'], taisei: ['kyoto'], toba: ['kyoto', 'fushimi'],
    edo_surrender: ['edo'], tohoku: ['aizu', 'nagaoka', 'ojiya'], hakodate: ['hakodate'],
    ikedaya: ['kyoto'], 'harris-arrival-1856': ['shimoda'], 'harris-audience-1857': ['edo'],
    'august18-coup': ['kyoto'], 'taisei-hokan': ['kyoto'], 'aizu-siege': ['aizu'],
    'kinmon-conflict': ['kyoto'], 'satcho-agreement': ['kyoto'], 'royal-restoration': ['kyoto'],
    'toba-fushimi-battle': ['fushimi'], 'koshu-katsunuma': ['katsunuma'], 'edo-castle-surrender': ['edo'],
    'friendship-treaty-1854': ['yokohama'], 'namamugi-1862': ['namamugi'],
    'satsuma-britain-1863': ['kagoshima'], 'shimonoseki-1864': ['shimonoseki'],
    'hokuetsu-1868': ['ojiya', 'nagaoka'], 'hakodate-1869': ['hakodate'], 'teradaya-1866': ['fushimi'],
    'sakuradamon-1860': ['edo'], 'kazunomiya-marriage': ['edo'], 'roshigumi-1863': ['kyoto'],
    'satsuma-mission-1865': ['hashima'], 'yokosuka-1865': ['yokosuka'], 'paris-exposition-1867': ['paris'],
    'teradaya-1862': ['fushimi'], 'kameyama-shachu-procurement': ['nagasaki'],
    'shoin-voyage-attempt-1854': ['shimoda'], 'goryo-eji-formation-1867': ['kyoto'],
    'nagasaki-english-study-1867': ['nagasaki'], 'tenguto-uprising-westward': ['tsukuba', 'tsuruga'],
    'omiya-1867': ['kyoto']
  };

  function describe(data, view) {
    const { scene, center, incidents, origin } = view;
    const incident = incidents.find(i => i.id === (center.kind === 'incident' ? center.id : origin?.incidentId));
    const id = incident?.id || scene.event;
    const eventPlaces = incident ? data.incidents[id].placeIds : data.events[id].places;
    const person = center.kind === 'person' && data.people.find(p => p.id === center.id);
    const personal = person ? person.places : [];
    const places = [...new Set([...eventPlaces, ...personal])].map(key => ({
      id: key, name: data.places[key].name, personal: personal.includes(key),
      type: !eventPlaces.includes(key) ? 'personal' : settings[id]?.includes(key) ? 'site' : 'related'
    }));
    const event = incident ? { ...incident, kind: 'incident' } : {
      id, sceneId: scene.id, kind: 'event', title: scene.title, date: `${scene.year}年　${scene.era} ${scene.date}`,
      summary: scene.summary, evidence: scene.summaryEvidence
    };
    return { event, places, incident };
  }

  const names = { site: '発生地', related: '関連地', personal: '人物ゆかりの地' };
  const within = ([lon, lat], p) => lon >= p.lonMin && lon <= p.lonMax && lat >= p.latMin && lat <= p.latMax;
  const label = p => names[p.type] + (p.personal && p.type !== 'personal' ? '・人物ゆかりの地' : '');

  // The shared map lays out the text. These controls have their own padding
  // and hit area, and zoom can leave several long names against the same edge.
  function fitButtons(points, labels, width, height) {
    const compact = width < 320;
    const rectangles = [
      { left: 0, top: 0, right: 44, bottom: 60 },
      { left: width - 92, top: height - 25, right: width, bottom: height }
    ];
    const pins = points.map(p => ({ left: p.x - 7, top: p.y - 7, right: p.x + 7, bottom: p.y + 7 }));
    const overlaps = (a, b) => a.left < b.right + 2 && a.right + 2 > b.left
      && a.top < b.bottom + 2 && a.bottom + 2 > b.top;
    const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
    return labels.map((label, i) => {
      const p = points[i];
      const w = Math.max(24, label.box.right - label.box.left + (compact ? 4 : 12));
      function candidate(x, y) {
        const left = clamp(x, 4, width - w - 4), top = clamp(y, 4, height - 28);
        const rect = { left, top, right: left + w, bottom: top + 24 };
        const endX = clamp(p.x, left, rect.right), endY = clamp(p.y, top, rect.bottom);
        const score = rectangles.filter(b => overlaps(rect, b)).length * 1e6
          + pins.filter(b => overlaps(rect, b)).length * 1e4 + Math.hypot(p.x - endX, p.y - endY);
        return { rect, endX, endY, score };
      }
      let best = candidate(label.box.left - (compact ? 2 : 6), label.box.top - 1);
      if (best.score >= 1e4) {
        for (const left of [p.x + 12, p.x - w - 12, p.x - w / 2, 4, width - w - 4]) {
          for (let top = 4; top <= height - 28; top += 8) {
            const option = candidate(left, top);
            if (option.score < best.score) best = option;
          }
        }
      }
      const { rect, endX, endY } = best;
      rectangles.push(rect);
      const angle = Math.atan2(endY - p.y, endX - p.x);
      return { ...p, box: rect, leader: { x1: p.x + 7 * Math.cos(angle), y1: p.y + 7 * Math.sin(angle),
        x2: endX, y2: endY } };
    });
  }

  function createMapPanel(data, renderer, stage) {
    const { escapeHtml: esc } = root.BM_SEARCH;
    const { layoutMapLabels, projectMapCoord, mapViewBoxForPoint } = root.BM_MAP_VIEW || {};
    const { go, evidence, warning, stamp, years, introduction } = renderer;
    const $ = selector => stage.querySelector(selector);
    const scenes = data.scenes;
    let current;
    let coast;
    let failed = !root.BM_MAP_VIEW;
    const observer = new ResizeObserver(draw);
    const icon = type => `<i aria-hidden="true" class="symbol ${type}"></i>`;

    function load() {
      const script = document.getElementById('coastline');
      if (failed || script.src) return;
      script.type = '';
      script.onload = script.onerror = () => {
        const map = root.BM_MAP;
        if (map?.projection?.width && map.projection.height && Array.isArray(map.paths) && map.paths.some(p => p.id === 'JPN' && p.d)) {
          coast = map.paths.map(p =>
            `<path class="${p.id === 'JPN' ? 'japan' : 'land'}" d="${esc(p.d)}"/>`).join('');
        } else failed = true;
        draw();
      };
      script.src = script.dataset.src;
    }

    // Redraw the coast independently of the controls and text. In particular,
    // loading the optional map cannot steal focus from the fallback list.
    function draw() {
      const figure = $('#geography');
      if (!figure || !current) return;
      const w = figure.clientWidth, h = figure.clientHeight;
      if (!w || !h) return;
      if (failed) {
        figure.classList.add('missing');
        figure.innerHTML = '<p role="status">地図を読み込めませんでした。地点一覧から選べます。</p>';
        return;
      }
      if (!coast) return;
      const { projection } = root.BM_MAP;
      const { places, place } = current;
      const points = places.filter(p => within(data.places[p.id].coord, projection)).map(p => {
        const [x, y] = projectMapCoord(data.places[p.id].coord, projection);
        return { ...p, x, y };
      });
      const focus = points.find(p => p.id === place);
      const box = focus ? mapViewBoxForPoint(focus, projection) : { x: 0, y: 0, ...projection };
      const scale = Math.min(w / box.width, h / box.height);
      const dx = (w - box.width * scale) / 2 - box.x * scale;
      const dy = (h - box.height * scale) / 2 - box.y * scale;
      const visible = points.map(p => ({ ...p, x: dx + p.x * scale, y: dy + p.y * scale }))
        .filter(p => p.x >= 8 && p.x <= w - 8 && p.y >= 8 && p.y <= h - 8);
      const labels = fitButtons(visible, layoutMapLabels(visible, { width: w, height: h }), w, h);
      // Pointer targets can overlap in Kyoto and other dense areas. Choose
      // the nearest registered point without moving any geographic coordinates.
      const markers = visible.map((p, i) => {
        const l = labels[i];
        const active = p.id === place;
        return `<g class="spot ${p.type}${active ? ' chosen' : ''}">
          <line x1="${l.leader.x1}" y1="${l.leader.y1}" x2="${l.leader.x2}" y2="${l.leader.y2}"/>
          <circle class="glow" cx="${p.x}" cy="${p.y}" r="10"/>
          ${p.personal && p.type !== 'personal' ? `<circle class="also-personal" cx="${p.x}" cy="${p.y}" r="9"/>` : ''}
          ${p.type === 'personal' ? `<circle cx="${p.x}" cy="${p.y}" r="5"/>` :
            `<rect x="${p.x - 5}" y="${p.y - 5}" width="10" height="10" transform="rotate(45 ${p.x} ${p.y})"/>`}
          <circle data-place="${esc(p.id)}" class="hit" cx="${p.x}" cy="${p.y}" r="12"/></g>`;
      }).join('');
      const buttons = labels.map(l => `<button class="map-label ${l.type}${w < 320 ? ' narrow' : ''}" data-place="${esc(l.id)}"
        aria-pressed="${place === l.id}" aria-label="${esc(l.name)}（${label(l)}）を選択"
        style="left:${l.box.left}px;top:${l.box.top}px">${esc(l.name)}</button>`).join('');
      figure.onclick = e => {
        if (!e.target.matches('.hit')) return;
        const { left, top } = figure.getBoundingClientRect();
        const distance = p => Math.hypot(e.clientX - left - p.x, e.clientY - top - p.y);
        const nearest = visible.reduce((a, b) => distance(a) < distance(b) ? a : b);
        e.stopPropagation();
        figure.querySelector(`button[data-place="${nearest.id}"]`).click();
      };
      const wasFocused = figure.contains(document.activeElement) && document.activeElement.dataset.place;
      figure.innerHTML = `<svg class="geo" aria-hidden="true" viewBox="0 0 ${w} ${h}">
        <g transform="translate(${dx} ${dy}) scale(${scale})">${coast}</g>${markers}</svg>${buttons}`;
      if (wasFocused) figure.querySelector(`button[data-place="${wasFocused}"]`)?.focus({ preventScroll: true });
    }

    function options() {
      return scenes.map(s => `<option value="${s.id}">${root.innerWidth <= 720 ? s.year + '年　' + esc(s.date) : stamp(s.id)}</option>`).join('');
    }

    const breakpoint = root.matchMedia('(max-width:720px)');
    breakpoint.addEventListener('change', () => {
      if (!current) return;
      const scene = $('#scene');
      const selected = scene.value;
      scene.innerHTML = options();
      scene.value = selected;
    });

    function mount() {
      stage.innerHTML = `<div class="journey">
        <section class="transport panel" aria-label="年代再生">
          <div class="playback"><button id="play"></button>
            <button id="speed" aria-label="早送り 2倍">早送り ×2</button>
            <button id="restart" aria-label="1853年から再生">最初から</button></div>
          <div class="stepper"><button data-step="-1" aria-label="前の時点">‹</button>
            <select id="scene" aria-label="選択時点">${options()}</select>
            <button data-step="1" aria-label="次の時点">›</button></div>
          <div class="map-range"><span id="elapsed" aria-hidden="true"></span><input type="range" id="scrub" min="0" max="${scenes.length - 1}" aria-label="時点を動かす"><span id="ordinal"></span></div>
        </section>
        <section class="cartography panel" aria-label="日本地図">
          <div id="mapHeading" aria-live="polite" aria-atomic="true"></div>
          <div class="map-frame">
            <div id="geography"><p role="status">地図を読み込んでいます…</p></div>
            <span class="compass" aria-hidden="true">N</span><small class="map-credit">Natural Earth</small>
          </div>
          <div class="map-footer"><div class="map-legend"></div>
            <button id="resetMap" hidden>日本全図</button></div>
        </section>
        <div id="mapStory" class="panel"></div>
        <section id="mapPlaces" class="panel" aria-label="地点一覧"></section>
      </div>`;
      observer.observe($('#geography'));
      load();
    }

    function render(state, view) {
      if (!$('#geography')) mount();
      const { scene, center, incidents, people } = view;
      const { places, event, incident } = describe(data, view);
      if (!places.some(p => p.id === state.place)) state.place = '';
      current = { places, place: state.place };
      const index = scenes.findIndex(s => s.id === scene.id);
      $('#scene').value = scene.id;
      $('#scrub').value = index;
      $('#scrub').setAttribute('aria-valuetext', stamp(scene.id));
      $('#ordinal').textContent = `${index + 1} / ${scenes.length}`;
      $('[data-step="-1"]').disabled = !index;
      $('[data-step="1"]').disabled = index === scenes.length - 1;
      $('#resetMap').hidden = !state.place;
      $('#mapHeading').innerHTML = `<div class="map-date">${renderer.dated(event.date, scene.id)} ${warning(event.evidence)}</div>
        <h2 id="mapTitle">${esc(event.title)}</h2><p class="intro">${esc(introduction(event))}</p>`;
      const roles = { context: '背景', onsite: '現場', decision: '意思決定' };
      const cast = incident ? incident.participants.map(p => ({
        id: p.personId, name: p.displayName, label: roles[p.involvement], involvement: p.involvement
      })) : scene.people.map(id => ({ id, name: people.find(p => p.id === id)?.display }));
      const character = p => `<button ${go({ kind: 'person', id: p.id, sceneId: scene.id }, incident?.id)}>
        ${esc(p.name)}${p.label ? `<small class="${p.involvement}">${p.label}</small>` : ''}</button>`;
      const choice = i => `<button data-map-event="${esc(i.id)}" aria-pressed="${i.id === event.id}">
        ${esc(i.title)}${years(i.date, scene.year) ? `<small>${years(i.date, scene.year)}</small>` : ''}</button>`;
      const sorted = [...incidents].sort((a, b) => Number(scene.title.includes(b.title)) - Number(scene.title.includes(a.title)));
      const subject = ['incident','event'].includes(center.kind) ? '' :
        `<button class="map-subject" ${go(center, state.via)}>${esc(center.title)}の関係図へ ›</button>`;
      $('#mapStory').innerHTML = `<h3>事件を選ぶ</h3>
        <div class="story-choices">${choice({ id: scene.event, title: '主要事件' })}${sorted.map(choice).join('')}</div>
        <button class="primary" ${go(event)}>${esc(event.title)}の関係図へ　›</button>
        ${subject}${evidence(event.evidence, incident ? '事件の出典' : '主要事件の出典')}
        <h3>${incident ? '事件での役割' : 'この時期の主要人物'}</h3>
        <div class="cast event-links">${cast.map(character).join('')}</div>`;
      const types = Object.keys(names).filter(type => places.some(p => p.type === type || (type === 'personal' && p.personal)));
      $('.map-legend').innerHTML = types.map(type => `<span>${icon(type)}${names[type]}</span>`).join('');
      const card = p => {
        const item = data.places[p.id];
        const outside = !within(item.coord, root.BM_MAP?.projection || { lonMin: 127, lonMax: 146.5, latMin: 25, latMax: 46.3 });
        return `<div class="place-entry"><button data-place="${esc(p.id)}" aria-pressed="${state.place === p.id}">
          ${icon(p.type)}${esc(p.name)} <small>${label(p)}${outside ? '・地図の範囲外' : ''}</small></button>
          ${state.place === p.id ? `<p>${esc(item.note)}</p>${evidence(item.evidence, '地点の出典')}` : ''}</div>`;
      };
      $('#mapPlaces').innerHTML = `<h3>地点一覧${center.kind === 'person' ? `　${esc(center.title)}のゆかりの地を含む` : ''}</h3>
        <div class="place-grid">${places.map(card).join('')}</div>${incident ? '' : evidence(scene.evidence, '主要事件の地点・主要人物の出典')}
        ${center.kind === 'person' ? evidence(center.introEvidence, '人物の出典') : ''}`;
      draw();
    }

    function leave() {
      observer.disconnect();
      current = null;
    }
    return { render, leave };
  }
  return { createMapPanel, describe };
}));
