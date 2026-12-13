(() => {
  'use strict';

  function showFatalError(error) {
    console.error(error);
    document.documentElement.classList.remove('app-loading');
    const status = document.querySelector('#appStatus');
    if (!status) return;
    document.querySelectorAll('.page > :not(#appStatus)').forEach(element => { element.hidden = true; });
    status.hidden = false;
    status.innerHTML = '<h1>表示データを読み込めませんでした</h1><p>ページを再読み込みしてください。解決しない場合は、公開ファイルに <code>data.js</code> と <code>src/</code> が含まれているか確認してください。</p>';
  }

  try {
    initialize();
  } catch (error) {
    showFatalError(error);
  }

  function initialize() {
  const data = window.BM_DATA;
  if (!data) throw new Error('data.js could not be loaded');
  const requiredModules = [
    'BM_DOMAIN',
    'BM_STATE',
    'BM_ROUTER',
    'BM_SEARCH',
    'BM_MAP_VIEW',
    'BM_RENDER_SHARED',
    'BM_RENDER_SCENE',
    'BM_RENDER_PEOPLE',
    'BM_RENDER_FACTIONS',
    'BM_RENDER_RELATIONS',
    'BM_RENDER_EVENTS'
  ];
  for (const name of requiredModules) {
    if (!window[name]) throw new Error(`${name} could not be loaded`);
  }

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const domain = window.BM_DOMAIN.createDomain(data);
  let storage = null;
  try {
    storage = window.localStorage;
  } catch {
  }
  const environment = { history: window.history, location: window.location, storage };
  const initial = window.BM_ROUTER.readInitialRoute(data, domain, environment);
  const state = window.BM_STATE.createState(data, domain, initial);
  const actions = {};
  const context = { $, $$, actions, data, domain, state };
  context.shared = window.BM_RENDER_SHARED.createShared(context);

  const sceneRenderer = window.BM_RENDER_SCENE.createSceneRenderer(context);
  const peopleRenderer = window.BM_RENDER_PEOPLE.createPeopleRenderer(context);
  const factionsRenderer = window.BM_RENDER_FACTIONS.createFactionsRenderer(context);
  const relationsRenderer = window.BM_RENDER_RELATIONS.createRelationsRenderer(context);
  const eventsRenderer = window.BM_RENDER_EVENTS.createEventsRenderer(context);
  const mapRenderer = window.BM_MAP_VIEW.createMapRenderer(context, window.BM_MAP);
  const searchController = window.BM_SEARCH.createSearchController(context);

  function scene() {
    return data.scenes[state.scene];
  }

  function renderActiveView() {
    const renderers = {
      people: peopleRenderer.render,
      factions: factionsRenderer.render,
      relations: relationsRenderer.render,
      map: mapRenderer.render,
      events: eventsRenderer.render,
      sources: sceneRenderer.renderSources
    };
    renderers[state.view]();
  }

  let appliedLocation = '';

  function renderAll(options = {}) {
    clearCopyStatuses();
    window.BM_STATE.ensureSelections(state, data, domain);
    context.shared.preserveFocus(() => {
      sceneRenderer.renderScene();
      sceneRenderer.renderTabs();
      renderActiveView();
      renderSelectionStatus();
    });
    window.BM_ROUTER.writeRoute(state, scene(), environment, options);
    appliedLocation = window.location.href;
    requestAnimationFrame(revealActiveTab);
  }

  function renderSelectionStatus() {
    const status = $('#selectionStatus');
    const preferred = domain.getPerson(state.preferredPerson);
    if (!preferred || preferred.id === state.selectedPerson) {
      status.hidden = true;
      status.replaceChildren();
      delete status.dataset.message;
      return;
    }
    const nearest = domain.nearestSceneForPerson(preferred, state.scene);
    const nearestScene = data.scenes[nearest];
    const name = domain.statusAt(preferred, nearest).display;
    const [firstYear, lastYear] = preferred.activeRange.map(index => data.scenes[index].year);
    const period = firstYear === lastYear ? `${firstYear}年` : `${firstYear}〜${lastYear}年`;
    const message = `選択中の${name}は${period}の時点に登場するため、この時点では表示していません。`;
    if (status.dataset.message === `${message}${nearest}`) {
      status.hidden = false;
      return;
    }
    const esc = context.shared.escapeHtml;
    status.dataset.message = `${message}${nearest}`;
    status.innerHTML = `<span>${esc(message)}</span> <button type="button" class="link-button" data-preferred-scene="${nearest}">${esc(nearestScene.year)}年「${esc(nearestScene.title)}」の${esc(name)}へ</button>`;
    status.querySelector('[data-preferred-scene]').addEventListener('click', event => setScene(event.currentTarget.dataset.preferredScene));
    status.hidden = false;
  }

  function setScene(sceneIndex, options = {}) {
    searchController.clearStatus();
    // Selecting a faction also selects a representative. Keep the user's original choice.
    state.followPerson ??= state.view !== 'factions';
    window.BM_STATE.setScene(state, data, sceneIndex);
    if (options.view && window.BM_STATE.views.has(options.view)) {
      state.view = options.view;
      state.selectedIncident = '';
    }
    window.BM_STATE.ensureSelections(state, data, domain, state.followPerson);
    renderAll({ historyMode: options.historyMode || 'push' });
    if (options.scroll) $('.card-button.selected')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function selectPerson(id, nextView = null, sceneId) {
    searchController.clearStatus();
    if (!window.BM_STATE.selectPerson(state, data, domain, id, domain.sceneById.get(sceneId)?.index)) return;
    if (nextView) state.view = nextView;
    renderAll({ historyMode: 'push' });
  }

  function revealPersonDetail(fromMap = false) {
    if (!window.matchMedia('(max-width: 920px)').matches) {
      if (fromMap) revealTarget($('#personDetail .detail-title'));
      return;
    }
    requestAnimationFrame(() => {
      $('#personDetail').scrollIntoView({ block: 'start', behavior: 'auto' });
      $('#personBackToList')?.focus({ preventScroll: true });
    });
  }

  function selectFaction(name, nextView = 'factions') {
    searchController.clearStatus();
    if (!window.BM_STATE.selectFaction(state, data, domain, name)) return;
    state.view = nextView;
    renderAll({ historyMode: 'push' });
  }

  function setView(view) {
    if (!window.BM_STATE.views.has(view)) return;
    searchController.clearStatus();
    state.view = view;
    renderAll({ historyMode: 'push' });
  }

  function openMap() {
    setView('map');
    revealTarget($('#historyMap'), $('#view-map'));
  }

  function openEvent(id, options = {}) {
    const incident = Object.hasOwn(data.incidents || {}, id) ? data.incidents[id] : null;
    const index = incident ? domain.sceneById.get(incident.sceneId)?.index : domain.eventScene.get(id);
    if (index === undefined) return;
    searchController.clearStatus();
    state.scene = index;
    state.selectedIncident = incident?.id || '';
    if (incident) {
      const participantIds = new Set(incident.participants.map(item => item.personId));
      const current = [options.personId, state.preferredPerson, state.selectedPerson].find(personId => participantIds.has(personId));
      window.BM_STATE.selectPerson(state, data, domain, current || incident.participants[0].personId);
    } else {
      window.BM_STATE.ensureSelections(state, data, domain);
    }
    state.view = 'events';
    renderAll({ historyMode: 'push' });
    const personCard = options.focusPerson && $$('#eventDetail .incident-person[data-event-person]')
      .find(button => button.dataset.eventPerson === options.personId);
    // Keep the involvement category beside the role even in the middle of a long lane.
    if (personCard) personCard.querySelector('.incident-focus-label').hidden = false;
    revealTarget(personCard || $('#eventDetailTitle'));
  }

  function revealTarget(target, container = target) {
    if (!target) return;
    if (target.tabIndex < 0) target.tabIndex = -1;
    container.style.scrollMarginTop = `${$('.tabs-shell').getBoundingClientRect().height + 16}px`;
    container.scrollIntoView({ block: 'start', behavior: 'auto' });
    target.focus({ preventScroll: true });
  }

  function syncRoute(historyMode = 'replace') {
    window.BM_ROUTER.writeRoute(state, scene(), environment, { historyMode });
    appliedLocation = window.location.href;
  }

  function selectGuide(id) {
    window.BM_STATE.applyRoute(state, data, { guide: id });
    renderAll({ historyMode: 'push' });
  }

  Object.assign(actions, { openEvent, openMap, revealPersonDetail, selectFaction, selectGuide, selectPerson, setScene, setView, syncRoute });

  function clearCopyStatuses() {
    $$('[data-copy-status]').forEach(status => { status.textContent = ''; });
  }

  async function copyCurrentUrl(event) {
    clearCopyStatuses();
    const status = event.currentTarget.id === 'sceneCopyLink' ? $('#sceneCopyStatus') : $('#copyStatus');
    try {
      await navigator.clipboard.writeText(location.href);
      status.textContent = '表示中の状態を共有するURLをコピーしました。';
    } catch {
      status.textContent = `URL: ${location.href}`;
    }
  }

  function openSourcesFromFooter() {
    setView('sources');
    const sourcesView = $('#view-sources');
    sourcesView.focus({ preventScroll: true });
    sourcesView.scrollIntoView({ block: 'start' });
  }

  function resetApp(event) {
    event.preventDefault();
    window.BM_STATE.resetState(state, data, domain);
    $('#relationType').value = 'all';
    $('#globalSearch').value = '';
    $('#sceneDetails').open = false;
    searchController.close();
    searchController.clearStatus();
    renderAll({ historyMode: 'push' });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  let sceneRangeChanging = false;
  $('#sceneSelect').addEventListener('change', event => {
    setScene(event.target.value);
  });
  $('#sceneRange').addEventListener('input', event => {
    setScene(event.target.value, { historyMode: sceneRangeChanging ? 'replace' : 'push' });
    sceneRangeChanging = true;
  });
  $('#sceneRange').addEventListener('change', () => { sceneRangeChanging = false; });
  $('#prevScene').addEventListener('click', () => {
    setScene(state.scene - 1);
  });
  $('#nextScene').addEventListener('click', () => {
    setScene(state.scene + 1);
  });
  $('#clearPersonFilter').addEventListener('click', () => {
    state.personFactionFilter = 'すべて';
    peopleRenderer.render();
  });
  $('#relationType').addEventListener('change', event => {
    state.relationType = event.target.value;
    clearCopyStatuses();
    relationsRenderer.render();
  });
  const tabs = $$('.tab');
  const tabStrip = $('#primaryTabs');
  const previousTabs = $('#previousTabs');
  const nextTabs = $('#nextTabs');
  const narrowTabs = window.matchMedia('(max-width: 680px)');

  function updateTabScrollControls() {
    const overflow = narrowTabs.matches && tabStrip.scrollWidth > tabStrip.clientWidth + 2;
    previousTabs.hidden = !overflow || tabStrip.scrollLeft <= 2;
    nextTabs.hidden = !overflow || tabStrip.scrollLeft >= tabStrip.scrollWidth - tabStrip.clientWidth - 2;
  }

  function scrollTabsTo(left) {
    tabStrip.scrollTo({
      left,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    });
  }

  function revealActiveTab() {
    const activeTab = tabs.find(button => button.dataset.view === state.view);
    if (narrowTabs.matches && activeTab) {
      const tabBox = activeTab.getBoundingClientRect();
      const stripBox = tabStrip.getBoundingClientRect();
      scrollTabsTo(tabStrip.scrollLeft + tabBox.left - stripBox.left - (stripBox.width - tabBox.width) / 2);
    }
    updateTabScrollControls();
  }

  previousTabs.addEventListener('click', () => scrollTabsTo(tabStrip.scrollLeft - tabStrip.clientWidth * 0.72));
  nextTabs.addEventListener('click', () => scrollTabsTo(tabStrip.scrollLeft + tabStrip.clientWidth * 0.72));
  tabStrip.addEventListener('scroll', updateTabScrollControls, { passive: true });
  window.addEventListener('resize', revealActiveTab);
  tabs.forEach((button, index) => {
    button.addEventListener('click', () => setView(button.dataset.view));
    button.addEventListener('keydown', event => {
      let nextIndex = null;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = tabs.length - 1;
      if (nextIndex === null) return;
      event.preventDefault();
      setView(tabs[nextIndex].dataset.view);
      tabs[nextIndex].focus();
    });
  });
  $('#globalSearch').addEventListener('input', searchController.render);
  $('#globalSearch').addEventListener('keydown', searchController.handleKeydown);
  ['compositionstart', 'compositionupdate', 'compositionend', 'beforeinput', 'keyup', 'blur'].forEach(type =>
    $('#globalSearch').addEventListener(type, searchController.handleIME));
  ['click', 'focusin'].forEach(type => document.addEventListener(type, event => {
    if (!$('#searchResults').hidden && !event.target.closest('.global-search')) searchController.close();
  }));
  document.addEventListener('keydown', event => {
    if (event.key === '/' && document.activeElement !== $('#globalSearch')) {
      event.preventDefault();
      $('#globalSearch').focus();
    }
  });
  $('#footerSources').addEventListener('click', openSourcesFromFooter);
  $$('[data-copy-link]').forEach(button => button.addEventListener('click', copyCurrentUrl));
  $('#brandMarkHome').addEventListener('click', resetApp);
  $('#brandTitleHome').addEventListener('click', resetApp);
  function syncRouteFromLocation() {
    if (window.location.href === appliedLocation) return;
    searchController.clearStatus();
    const route = window.BM_ROUTER.readHashRoute(domain, window.location);
    window.BM_STATE.applyRoute(state, data, route);
    window.BM_STATE.ensureSelections(state, data, domain);
    renderAll();
  }
  window.addEventListener('hashchange', syncRouteFromLocation);
  window.addEventListener('popstate', syncRouteFromLocation);

  renderAll();
  mapRenderer.init();
  requestAnimationFrame(() => document.documentElement.classList.remove('app-loading'));
  }
})();
