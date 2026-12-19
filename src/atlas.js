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
  const initial = {
    sceneId: '1864-kinmon', limitId: '1864-kinmon', mode: 'current', kind: 'faction', id: 'satsuma',
    view: 'graph', filter: 'all', page: 0, edge: -1, early: 1, depth: 0, via: null, expanded: false
  };
  let state = { ...initial };

  function options() {
    return scenes.map(s => {
      const year = scenes.filter(item => item.year === s.year);
      const number = year.length > 1 ? '（' + (year.indexOf(s)+1) + '/' + year.length + '）' : '';
      return `<option value="${esc(s.id)}">${s.year}年${number}</option>`;
    }).join('');
  }

  function closeResults() {
    results.hidden = true;
    results.replaceChildren();
  }

  function locate() {
    let view = model.resolve(state);
    if (view.center) return view;
    const fallback = view.people.find(p => p.id === view.scene.people[0]) || view.people[0];
    state = { ...state, kind: 'person', id: fallback.id, edge: -1, page: 0, filter: 'all', via: null };
    view = model.resolve(state);
    return view;
  }

  function render(focus) {
    const old = state.id;
    const view = locate();
    $('#back').disabled = !state.depth;
    $('#limit').value = state.limitId;
    $('#filter').value = state.filter;
    $('#mode').value = state.mode;
    $('#filter').disabled = $('#mode').disabled = state.view === 'compare';
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === state.view));
    stage.innerHTML = renderer.render(state, view, compact ? 4 : 6);
    $('#notice').textContent = old !== state.id ? '選んだ対象の記録がないため、主要人物を表示しています。' : '';
    if (focus) {
      const target = $(focus) || $('#center') || $('#list h2') || $('#comparison h2');
      if (target) {
        if (target.tagName === 'H2') target.tabIndex = -1;
        target.focus({ preventScroll: true });
        if (focus === '#detail') {
          target.scrollTop = 0;
          target.scrollIntoView({ block: innerWidth <= 1000 ? 'start' : 'nearest' });
        } else if (focus === '#center') {
          window.scrollTo(0, 0);
          target.scrollIntoView({ block: 'nearest' });
        } else target.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  // Keep preview visits isolated from the six original routes and all bm.* keys.
  function save(method) {
    const url = new URL(location.href);
    url.hash = new URLSearchParams({ scene: state.sceneId, view: state.view,
      [state.kind]: state.id, limit: state.limitId, mode: state.mode, filter: state.filter });
    history[method]({ atlas: state }, '', url);
  }

  function change(patch, focus, replace = false) {
    closeResults();
    query.value = '';
    if ('sceneId' in patch || 'mode' in patch) patch.expanded = false;
    if (patch.sceneId && patch.sceneId !== state.sceneId && !('via' in patch)) patch.via = null;
    state = { ...state, edge: -1, page: 0, ...patch, depth: state.depth + (replace ? 0 : 1) };
    render(focus);
    save(replace ? 'replaceState' : 'pushState');
  }

  function select(node) {
    // Participants and incident-specific ties carry context, ordinary searches do not.
    change({ kind: node.go, id: node.id, sceneId: node.when, filter: 'all', via: node.via || null,
      view: state.view === 'compare' ? 'graph' : state.view }, node.via || 'path' in node ? '#detail' : '#center');
  }

  function setLimit(limitId) {
    const sceneId = index(state.sceneId) > index(limitId) ? limitId : state.sceneId;
    const via = index(limitId) < index(state.limitId) ? null : state.via;
    change({ sceneId, limitId, via }, state.view === 'compare' ? '#compareTab' : '#limit');
  }

  function search() {
    const matches = searchReading(reading, query.value, state);
    results.innerHTML = matches.map(m => `<button data-go="${m.kind}" data-id="${esc(m.id)}" data-when="${esc(m.sceneId)}">
      <b>${esc(m.title)}</b><small>${kindLabel[m.kind]} ・ ${m.kind === 'incident' ? esc(m.date) : scenes[index(m.sceneId)].year + '年'} ${esc(m.role)}</small></button>`).join('')
      || '<p>閲覧上限までの記録に一致する項目がありません。</p>';
    results.hidden = false;
    results.scrollTop = 0;
  }

  $('#limit').innerHTML = options();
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
    if (id === 'limit') setLimit(value);
    if (id === 'scene') change({ sceneId: value }, '#scene');
    if (id === 'scrub') change({ sceneId: scenes[Number(value)].id }, '#scrub');
    if (id === 'filter' || id === 'mode') change({ [id]: value }, '#' + id);
    if (id === 'earlier') change({ early: Number(value) }, '#earlier');
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.search')) closeResults();
    const button = event.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    if (button.id === 'back') history.back();
    else if (button.id === 'moreEvents') change({ expanded: !state.expanded, page: state.page, edge: state.edge }, '#moreEvents', true);
    else if (d.view) change({ view: d.view }, '#' + button.id);
    else if (d.go) select(d);
    else if (d.advance) setLimit(d.advance);
    else if ('tick' in d) change({ sceneId: d.when }, '#scene');
    else if (d.step) change({ sceneId: scenes[index(state.sceneId) + Number(d.step)].id }, `[data-step="${d.step}"]`);
    else if (d.edge) change({ edge: Number(d.edge), page: state.page }, '#detail');
    else if (d.page) change({ page: Number(d.page) }, `[aria-label="${button.getAttribute('aria-label')}"]`);
    else if ('reset' in d) change({ filter: 'all' }, '#filter');
    else if ('center' in d) change({ page: state.page }, '#detail', true);
  });
  stage.addEventListener('error', event => {
    if (event.target.tagName === 'IMG') event.target.hidden = true;
  }, true);
  window.addEventListener('resize', () => {
    if (compact === (innerWidth <= 640)) return;
    compact = innerWidth <= 640;
    const opened = [...stage.querySelectorAll('.evidence')].map(item => item.open);
    state.page = 0;
    render();
    stage.querySelectorAll('.evidence').forEach((item, i) => { item.open = opened[i]; });
    save('replaceState');
  });
  window.addEventListener('popstate', event => {
    if (!event.state?.atlas) return;
    closeResults();
    query.value = '';
    state = event.state.atlas;
    render(state.edge >= 0 ? '#detail' : '#center');
  });
  if (history.state?.atlas) state = history.state.atlas;
  render();
  save('replaceState');
}()).catch(error => {
  document.querySelector('#notice').textContent = '試作の読み込みに失敗しました。ビルド後の dist/preview.html を開いてください。';
  console.error(error);
});
