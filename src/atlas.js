(async function startAtlas() {
  'use strict';

  const $ = selector => document.querySelector(selector);
  // This preview restores focus and scroll together. Native restoration would
  // scroll back to the outgoing detail after popstate has revealed the chart.
  history.scrollRestoration = 'manual';
  const data = window.BM_DATA;
  const { escapeHtml: esc } = window.BM_SEARCH;
  const { searchReading } = window.BM_ATLAS_SEARCH;
  const { createRenderer, kindLabel } = window.BM_ATLAS_RENDERER;
  const table = document.documentElement.dataset.factions;
  const ids = table ? JSON.parse(table) : (await (await fetch('schema/v2/id-mappings.json')).json()).factions;
  const reading = window.BM_READING.createReading(data, ids);
  const model = window.BM_ATLAS_MODEL.createAtlasModel(reading, ids);
  const renderer = createRenderer(data, model);
  let compact = innerWidth <= 640;
  const stage = $('#stage');
  const query = $('#query');
  const results = $('#results');
  const scenes = data.scenes;
  const index = id => scenes.findIndex(s => s.id === id);
  const routes = window.BM_ATLAS_STATE.createAtlasState(data, ids, model);
  const map = window.BM_ATLAS_MAP.createMapPanel(data, renderer, stage);
  let state;
  const duration = 8000;
  let timer = null;
  let deadline;
  // popstate runs after the destination is active. Keep any uncommitted
  // fraction against the entry being left, never on the destination.
  const interrupted = new Map();
  let entryId;
  let sequence = 0;
  const last = () => index(state.sceneId) === scenes.length - 1;

  function closeResults() {
    results.hidden = true;
    results.replaceChildren();
  }

  function locate() {
    const view = model.resolve(state);
    if (view.center) return view;
    const fallback = view.people.find(p => p.id === view.scene.people[0]) || view.people[0];
    const target = state.view === 'map' || state.kind === 'event' || state.kind === 'incident'
      ? { kind: 'event', id: view.scene.event } : { kind: 'person', id: fallback.id };
    state = { ...state, ...target, edge: -1, page: 0, filter: 'all', via: null };
    return model.resolve(state);
  }

  function controls() {
    if (state.view !== 'map') return;
    const playing = timer !== null;
    $('#play').textContent = playing ? '一時停止' : last() ? '最初から再生' : state.remaining < 1 ? '再開' : '再生';
    $('#play').classList.toggle('playing', playing);
    const track = $('.map-range');
    const progress = $('#elapsed');
    progress.replaceChildren();
    if (playing) progress.append(document.createElement('i'));
    track.style.setProperty('--elapsed', (1 - state.remaining) * 100 + '%');
    track.style.setProperty('--delay', duration * state.remaining / state.speed + 'ms');
    $('#restart').hidden = last();
    $('#speed').setAttribute('aria-pressed', state.speed === 2);
  }

  function render(focus) {
    const old = state.id;
    const view = locate();
    const mapping = state.view === 'map';
    $('#back').disabled = !state.depth;
    $('#filter').value = state.filter;
    $('#mode').value = state.mode;
    $('#filter').hidden = $('#mode').hidden = mapping || state.view === 'compare' || state.kind === 'event';
    $('#returnMap').hidden = !state.returnMap;
    if (state.returnMap) $('#returnMap').textContent = scenes[index(state.returnMap.sceneId)].year + '年の地図に戻る';
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === state.view));
    if (mapping) {
      map.render(state, view);
      controls();
    } else {
      map.leave();
      stage.innerHTML = renderer.render(state, view, compact ? 4 : 6);
    }
    $('#notice').textContent = old !== state.id && state.kind === 'person' ? '選んだ対象の記録がないため、主要人物を表示しています。' : '';
    if (!focus) return;
    let target = $(focus) || $('#play') || $('#center') || $('#list h2') || $('#comparison h2');
    if (!target) return;
    const revealEvent = compact && 'mapEvent' in target.dataset;
    if (revealEvent) target = $('#mapTitle');
    if (target.disabled && target.dataset.step) target = $('#scene');
    if (target.tagName === 'H2') target.tabIndex = -1;
    target.focus({ preventScroll: true });
    if (focus === '#detail') {
      target.scrollTop = 0;
      target.scrollIntoView({ block: innerWidth <= 1000 ? 'start' : 'nearest' });
    } else if (['#center', '#play', '#compareTab', '#graphTab', '#listTab'].includes(focus)) {
      window.scrollTo(0, 0);
      if (focus === '#play' && compact) $('.transport').scrollIntoView({ block: 'start' });
      else target.scrollIntoView({ block: 'nearest' });
    } else if (revealEvent) {
      $('#mapHeading').scrollIntoView({ block: 'start' });
    } else target.scrollIntoView({ block: 'nearest' });
  }

  // Only this page's history state holds playback progress, never bm.* storage.
  function save(method) {
    const url = new URL(location.href);
    url.hash = routes.toHash(state);
    if (method === 'pushState') {
      // A new branch discards the browser's forward entries.
      for (const [key, progress] of interrupted) {
        if (progress.depth >= state.depth) interrupted.delete(key);
      }
      entryId = null;
    }
    entryId ||= performance.timeOrigin + '-' + ++sequence;
    history[method]({ atlas: state, entryId }, '', url);
  }

  function cancel() {
    clearTimeout(timer);
    timer = null;
  }

  function remaining() {
    return Math.max(.001, Math.min(1, (deadline - performance.now()) * state.speed / duration));
  }

  function pause() {
    if (timer === null) return;
    state.remaining = remaining();
    cancel();
    controls();
    save('replaceState');
  }

  function play() {
    if (timer !== null || state.view !== 'map' || last() || document.hidden) return;
    const delay = duration * state.remaining / state.speed;
    deadline = performance.now() + delay;
    timer = setTimeout(() => {
      cancel();
      if (document.hidden || state.view !== 'map' || last()) return controls();
      visitScene(scenes[index(state.sceneId) + 1].id, null, true);
      play();
    }, delay);
    controls();
  }

  function change(patch, focus, replace = false) {
    pause();
    closeResults();
    query.value = '';
    if ('sceneId' in patch || 'mode' in patch) patch.expanded = false;
    if (patch.sceneId && patch.sceneId !== state.sceneId && !('via' in patch)) patch.via = null;
    if (patch.view && patch.view !== 'map' && state.view === 'map') patch.returnMap = routes.position(state);
    if (patch.view === 'map') patch.returnMap = null;
    if (patch.kind === 'event') {
      patch.mode = 'current';
      patch.filter = 'all';
    }
    state = { ...state, edge: -1, page: 0, ...patch, depth: state.depth + (replace ? 0 : 1) };
    render(focus);
    save(replace ? 'replaceState' : 'pushState');
  }

  function visitScene(sceneId, focus, replace = false) {
    const scene = scenes[index(sceneId)];
    if (!scene) return;
    const overview = ['event','incident'].includes(state.kind) ? { kind: 'event', id: scene.event } : {};
    change({ ...overview, sceneId, via: null, remaining: 1, place: '' }, focus, replace);
  }

  function restart() {
    change({ sceneId: scenes[0].id, kind: 'event', id: scenes[0].event, via: null, place: '', remaining: 1 }, '#play');
    play();
  }

  function returnToMap() {
    if (state.returnMap) change({ ...state.returnMap, view: 'map', mode: 'current', filter: 'all' }, '#play');
  }

  function show(view) {
    if (view === 'map' && state.returnMap && state.view === 'compare') return returnToMap();
    if (view === state.view && state.edge < 0) {
      const anchor = view === 'map' ? $('.transport') : $('#center') || $('#list h2') || $('#comparison');
      anchor?.scrollIntoView({ block: view === 'map' ? 'start' : 'center' });
      return;
    }
    if (view === 'map') {
      const saved = state.returnMap;
      const same = saved && ['sceneId','kind','id','via'].every(key => state[key] === saved[key]);
      change({ view, ...(same ? saved : { place: '', remaining: 1 }) }, '#play');
    } else {
      change({ view }, '#' + view + 'Tab');
    }
  }

  function select(node) {
    const view = state.view === 'list' ? 'list' : 'graph';
    const focus = node.via || 'path' in node || (innerWidth <= 1000 && !['map','compare'].includes(state.view)) ? '#detail' : '#center';
    change({ kind: node.go, id: node.id, sceneId: node.when, filter: 'all', via: node.via || null,
      mode: state.view === 'map' || state.view === 'compare' ? 'current' : state.mode, view }, focus);
  }

  function search() {
    pause();
    const matches = searchReading(reading, query.value, state);
    results.innerHTML = matches.map(m => `<button data-go="${m.kind}" data-id="${esc(m.id)}" data-when="${esc(m.sceneId)}">
      <b>${esc(m.title)}</b><small>${kindLabel[m.kind]} ・ ${m.date ? renderer.dated(m.date, m.sceneId) : renderer.stamp(m.sceneId)} ${esc(m.role)} ${m.reviewStatus ? renderer.warning(m) : ''}</small></button>`).join('')
      || '<p>一致する項目がありません。</p>';
    results.hidden = false;
    results.scrollTop = 0;
  }

  query.addEventListener('input', event => { if (!event.isComposing) search(); });
  query.addEventListener('focus', search);
  query.addEventListener('click', search);
  $('.search').addEventListener('focusout', event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closeResults();
  });
  $('.search').addEventListener('keydown', event => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape') {
      query.focus();
      closeResults();
      return;
    }
    if (event.key === 'Enter' && event.target === query) {
      results.querySelector('button')?.click();
      return;
    }
    if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    if (results.hidden) search();
    const next = event.key === 'ArrowDown' ? 1 : -1;
    const buttons = [query, ...results.querySelectorAll('button')];
    buttons[(buttons.indexOf(event.target) + next + buttons.length) % buttons.length].focus();
  });

  document.addEventListener('change', event => {
    const { id, value } = event.target;
    if (id === 'scene') visitScene(value, '#scene');
    if (id === 'scrub') visitScene(scenes[Number(value)].id, '#scrub');
    if (id === 'filter' || id === 'mode') change({ [id]: value }, '#' + id);
    if (id === 'earlier') change({ early: Number(value) }, '#earlier');
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.search')) closeResults();
    const button = event.target.closest('button, [data-place]');
    if (!button) return;
    const d = button.dataset;
    if (button.id === 'back') {
      pause();
      history.back();
    } else if (button.id === 'returnMap') returnToMap();
    else if (button.id === 'play') {
      if (timer !== null) pause();
      else if (last()) restart();
      else play();
    } else if (button.id === 'speed') {
      const playing = timer !== null;
      pause();
      state.speed = state.speed === 1 ? 2 : 1;
      controls();
      save('replaceState');
      if (playing) play();
    } else if (button.id === 'restart') restart();
    else if (d.mapEvent) {
      const incident = d.mapEvent !== scenes[index(state.sceneId)].event;
      change({ kind: incident ? 'incident' : 'event', id: d.mapEvent, via: null, place: '' },
        `[data-map-event="${d.mapEvent}"]`);
    } else if (d.place || button.id === 'resetMap') {
      const place = d.place === state.place ? '' : d.place || '';
      const focus = button.closest('#mapPlaces') ? '#mapPlaces' : '#geography';
      change({ place }, d.place ? `${focus} button[data-place="${d.place}"]` : '#play');
    } else if (button.id === 'moreEvents') change({ expanded: !state.expanded, page: state.page, edge: state.edge }, '#moreEvents', true);
    else if (d.view) show(d.view);
    else if (d.go) select(d);
    else if ('tick' in d) visitScene(d.when, '#scene');
    else if (d.step) visitScene(scenes[index(state.sceneId) + Number(d.step)]?.id, `[data-step="${d.step}"]`);
    else if (d.edge) change({ edge: Number(d.edge), page: state.page }, '#detail');
    else if (d.page) change({ page: Number(d.page) }, `[aria-label="${button.getAttribute('aria-label')}"]`);
    else if ('reset' in d) change({ filter: 'all' }, '#filter');
    else if ('center' in d) change({ page: state.page }, '#detail', true);
  });
  // Stop before a selection opens, including native selects and keyboard use.
  stage.addEventListener('pointerdown', event => {
    if (event.target.closest('button, input, select, summary, a, .hit') && !event.target.closest('.playback')) pause();
  });
  stage.addEventListener('focusin', event => {
    if (!event.target.closest('.playback')) pause();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('pagehide', pause);
  stage.addEventListener('error', event => {
    if (event.target.tagName === 'IMG') event.target.hidden = true;
  }, true);
  window.addEventListener('resize', () => {
    if (compact === (innerWidth <= 640)) return;
    compact = innerWidth <= 640;
    if (state.view === 'map') return;
    const opened = [...stage.querySelectorAll('.evidence')].map(item => item.open);
    state.page = 0;
    render();
    stage.querySelectorAll('.evidence').forEach((item, i) => { item.open = opened[i]; });
    save('replaceState');
  });
  function restore(saved, focus) {
    if (timer !== null) interrupted.set(entryId, { depth: state.depth, remaining: remaining() });
    cancel();
    entryId = history.state?.entryId;
    closeResults();
    query.value = '';
    state = saved ? routes.restore(saved) : routes.fromHash(location.hash);
    if (state.view === 'map' && interrupted.has(entryId)) {
      state.remaining = interrupted.get(entryId).remaining;
      interrupted.delete(entryId);
    }
    render(focus ? state.view === 'map' ? '#play' : state.edge >= 0 ? '#detail' : '#center' : null);
    save('replaceState');
  }
  window.addEventListener('popstate', event => restore(event.state?.atlas, true));
  window.addEventListener('hashchange', () => {
    if (location.hash.slice(1) !== routes.toHash(state)) restore(null, true);
  });
  restore(history.state?.atlas, false);
}()).catch(error => {
  document.querySelector('#notice').textContent = '試作の読み込みに失敗しました。ビルド後の dist/preview.html を開いてください。';
  console.error(error);
});
