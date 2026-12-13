(function exposeSharedRenderer(root, factory) {
  root.BM_RENDER_SHARED = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => htmlEntities[character]);
  }

  const focusFallbacks = {
    people: ['#personDetail .detail-title'],
    factions: ['#factionDetail .detail-title'],
    relations: ['#relationGraph .graph-person.selected', '#relationMobile .relation-mobile-center'],
    map: ['#mapTitle'],
    events: ['#eventDetailTitle'],
    sources: ['#view-sources']
  };

  function isShown(element) {
    return Boolean(element?.isConnected && element.getClientRects().length);
  }

  function focusKey(element) {
    const attribute = [...(element?.attributes || [])].find(item => item.name.startsWith('data-'));
    return attribute ? `[${attribute.name}="${CSS.escape(attribute.value)}"]` : '';
  }

  function createShared(context) {
    const { $, data, state } = context;

    function scene() {
      return data.scenes[state.scene];
    }

    function preserveFocus(render) {
      const focused = document.activeElement;
      const hadFocus = Boolean(focused && focused !== document.body);
      const key = hadFocus ? focusKey(focused) : '';
      render();
      const current = document.activeElement;
      if (!hadFocus || (current && current !== document.body && current.isConnected)) return;
      const redrawn = key ? $(key) : null;
      if (isShown(redrawn)) {
        redrawn.focus({ preventScroll: true });
        return;
      }
      const fallback = (focusFallbacks[state.view] || []).map(selector => $(selector)).find(isShown);
      if (!fallback) return;
      if (!fallback.hasAttribute('tabindex')) fallback.tabIndex = -1;
      fallback.focus();
    }

    function factionLinkLabel(name) {
      const index = context.domain.nearestSceneForFaction(name, state.scene);
      const target = data.scenes[index];
      return index === state.scene ? name : `${name}（${target.year}年「${target.title}」へ）`;
    }

    function factionColor(name) {
      return data.factions[name]?.color || '#777';
    }

    function factionShort(name) {
      return data.factions[name]?.short || name.slice(0, 1);
    }

    function dateLabel(value) {
      return `${escapeHtml(value.year)}年（${escapeHtml(value.era)}）`;
    }

    function sourceCard(source) {
      const precision = source.locator
        ? `<span class="source-meta"><span>該当箇所: ${escapeHtml(source.locator)}</span><span>内容確認日: ${escapeHtml(source.contentCheckedAt)}</span></span>`
        : '';
      return `<a class="source" href="${escapeHtml(source.url)}" target="_blank" rel="noopener"><strong>${escapeHtml(source.title)}</strong><span class="muted">${escapeHtml(source.note)}</span>${precision}</a>`;
    }

    function sourceLinks(ids) {
      return [...new Set(ids || [])]
        .map(id => data.sources[id])
        .filter(Boolean)
        .map(sourceCard)
        .join('');
    }

    function avatar(person, faction, name = person.name, nameFallback = false) {
      const portrait = person.portrait;
      return `<span class="avatar ${portrait ? 'has-portrait' : ''}" style="background-color:${escapeHtml(factionColor(faction))}"><span aria-hidden="true">${escapeHtml(portrait || nameFallback ? name.slice(0, 2) : factionShort(faction))}</span>${portrait ? `<img data-portrait src="${escapeHtml(portrait.src)}" alt="${escapeHtml(portrait.alt)}" width="80" height="100" loading="lazy">` : ''}</span>`;
    }

    function bindPortraits(container) {
      container.querySelectorAll('img[data-portrait]').forEach(img => {
        const fallback = () => { img.hidden = true; };
        img.addEventListener('error', fallback, { once: true });
        if (img.complete && !img.naturalWidth) fallback();
      });
    }

    function portraitCredit(person, summary = `${person.name}の肖像：出典・利用条件`) {
      const portrait = person.portrait;
      if (!portrait) return '';
      return `<details class="source-disclosure portrait-credit"><summary>${escapeHtml(summary)}</summary><p>${escapeHtml(portrait.credit)}</p><p>${escapeHtml(portrait.identityNote)}</p><p>${escapeHtml(portrait.dateNote)}</p><p>原資料：${escapeHtml(portrait.originalSource || '書誌未確認')}</p><p>${escapeHtml(portrait.rightsNote)}</p><div class="source-list">${sourceLinks([portrait.sourceId, portrait.rightsSourceId])}</div></details>`;
    }

    function reviewBadge(evidence) {
      if (!evidence || evidence.reviewStatus === 'verified') return '';
      if (evidence.reviewStatus === 'disputed') {
        return '<span class="badge review-status disputed" title="複数の見解がある項目です">諸説あり</span>';
      }
      return '<span class="badge review-status" title="項目単位の出典を確認中です">出典校正中</span>';
    }

    function reviewReasonLabel(evidence) {
      if (!evidence?.reviewSummary?.trim() || !['needs_review', 'disputed'].includes(evidence.reviewStatus)) return '';
      return evidence.reviewStatus === 'disputed' ? '諸説がある点' : '確認中の点';
    }

    function reviewExplanation(evidence, id = '') {
      const label = reviewReasonLabel(evidence);
      if (!label) return '';
      return `<p class="review-explanation"${id ? ` id="${escapeHtml(id)}" tabindex="-1"` : ''}><strong>${label}</strong><br>${escapeHtml(evidence.reviewSummary)}</p>`;
    }

    function backgroundTerms(ids = []) {
      const terms = ids.map(id => data.terms?.[id]).filter(Boolean);
      if (!terms.length) return '';
      return `<section class="background-terms section"><h3>背景を知る</h3><div class="term-list">${terms.map(term => `<details class="background-term"><summary>${escapeHtml(term.title)}<span class="term-reading">${escapeHtml(term.kana)}</span></summary><p>${escapeHtml(term.meaning)} ${reviewBadge(term.evidence)}</p><p class="term-context">${escapeHtml(term.context)}</p><div class="source-list">${sourceLinks(term.evidence.sourceIds)}</div></details>`).join('')}</div></section>`;
    }

    return { avatar, backgroundTerms, bindPortraits, portraitCredit, dateLabel, escapeHtml, factionColor, factionLinkLabel, factionShort, preserveFocus, reviewBadge, reviewExplanation, reviewReasonLabel, scene, sourceCard, sourceLinks };
  }

  return { createShared, escapeHtml };
}));
