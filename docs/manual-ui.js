(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const modules = [...document.querySelectorAll('.module')];
  const steps = [...document.querySelectorAll('.practice-step')];
  const stepLinks = [...document.querySelectorAll('.practice-nav a')];
  const navLinks = [...document.querySelectorAll('.sidebar .nav-link')];
  const home = byId('inicio');
  const catalog = byId('modulos');
  const practice = byId('caso-practico');
  const searchView = byId('search-view');
  const search = byId('manual-search');
  const index = byId('manual-index');
  const progressKey = 'enmarcha:manual:credit-practice:v1';
  const mobile = matchMedia('(max-width: 840px)');
  const screenshotDialog = byId('screenshot-dialog');
  const clean = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const chapterTitle = chapter => chapter.querySelector('h2').textContent;
  const headingSelector = 'h1[tabindex], h2[tabindex], h3[tabindex]';

  let activeView;
  let progress = loadProgress();

  function loadProgress() {
    try {
      const value = JSON.parse(localStorage.getItem(progressKey));
      return new Set(Array.isArray(value) ? value.filter(id => steps.some(step => step.id === id)) : []);
    } catch {
      return new Set();
    }
  }

  function updateProgress() {
    byId('step-progress-label').textContent = `${progress.size} de ${steps.length} etapas completadas`;
    byId('step-progress').value = progress.size;
    byId('reset-progress').hidden = progress.size === 0;
    steps.forEach((step, i) => {
      const done = progress.has(step.id);
      step.querySelector('input[type=checkbox]').checked = done;
      stepLinks[i].toggleAttribute('data-done', done);
      if (done) stepLinks[i].setAttribute('aria-label', `${stepLinks[i].textContent.replace(/^\d/, '')}: completada`);
      else stepLinks[i].removeAttribute('aria-label');
    });
  }

  function saveProgress() {
    try { localStorage.setItem(progressKey, JSON.stringify([...progress])); } catch { /* Local file storage may be disabled. */ }
    updateProgress();
  }

  function makeCard(id, heading, caption, label) {
    const link = document.createElement('a');
    link.className = 'topic-card';
    link.href = `#${id}`;
    const title = document.createElement('strong');
    title.textContent = heading;
    const detail = document.createElement('span');
    detail.textContent = caption;
    if (label) {
      const tag = document.createElement('small');
      tag.textContent = label;
      link.append(tag);
    }
    link.append(title, detail);
    return link;
  }

  const records = [
    ...steps.map(step => ({ element: step, title: step.querySelector('h3').textContent, label: 'Caso práctico' })),
    ...modules.flatMap(chapter => {
      const title = chapterTitle(chapter);
      return [{ element: chapter, title, label: chapter.dataset.group }, ...[...chapter.querySelectorAll('.module-topic')].map(topic => ({
        element: topic, title: topic.querySelector('h3').textContent, label: title,
      }))];
    }),
  ].map(({ element, title, label }) => {
    const body = [...element.children].filter(child => child.matches('p:not(.eyebrow), ol, ul, figure, .table-scroll'))
      .map(child => child.textContent.replace('Ampliar captura', '').replace(/\s+/g, ' ').trim()).join(' ');
    return { id: element.id, title, label, headingKey: clean(`${title} ${label}`), bodyKey: clean(body), body };
  });

  function hideExcept(view) {
    [home, catalog, practice, searchView, ...modules].forEach(section => { section.hidden = section !== view; });
    activeView = view;
  }

  function highlightSidebar(id) {
    navLinks.forEach(link => {
      if (link.hash === `#${id}`) {
        link.setAttribute('aria-current', 'page');
        const group = link.closest('.nav-group');
        if (group) group.open = true;
      } else link.removeAttribute('aria-current');
    });
  }

  function focusHeading(heading) {
    if (!heading) return;
    heading.focus({ preventScroll: true });
    const top = Math.max(0, heading.getBoundingClientRect().top + window.scrollY - 16);
    window.scrollTo(0, heading.closest('.home-view') ? 0 : top);
  }

  function renderRoute({ focus = false } = {}) {
    const id = location.hash.slice(1);
    const target = byId(id);
    const step = target?.closest('.practice-step');
    const chapter = target?.closest('.module');
    const topic = target?.closest('.module-topic');
    search.value = '';
    let heading;
    if (step || id === practice.id) {
      const activeStep = step ?? steps[0];
      hideExcept(practice);
      steps.forEach((element, i) => {
        element.hidden = element !== activeStep;
        if (element === activeStep) stepLinks[i].setAttribute('aria-current', 'step');
        else stepLinks[i].removeAttribute('aria-current');
      });
      heading = id === practice.id ? practice.querySelector('h2') : activeStep.querySelector('h3');
    } else if (chapter) {
      hideExcept(chapter);
      heading = (topic ?? chapter).querySelector(headingSelector);
    } else {
      hideExcept(id === catalog.id ? catalog : home);
      heading = activeView.querySelector(headingSelector);
    }
    highlightSidebar(activeView.id);
    if (focus) focusHeading(heading);
  }

  function renderSearch() {
    const terms = [...new Set(clean(search.value).split(' ').filter(Boolean))];
    if (!terms.length) { renderRoute(); return; }
    const matches = records.map(record => {
      let relevance = 0;
      for (const term of terms) {
        if (record.headingKey.includes(term)) relevance += 3;
        else if (record.bodyKey.includes(term)) relevance++;
        else return null;
      }
      return { record, relevance };
    }).filter(Boolean).sort((a, b) => b.relevance - a.relevance);
    hideExcept(searchView);
    highlightSidebar('');
    const list = byId('search-results');
    const fragment = document.createDocumentFragment();
    matches.forEach(({ record }) => {
      const opening = terms.map(term => record.bodyKey.indexOf(term)).filter(position => position >= 0);
      const start = opening.length ? Math.max(0, Math.min(...opening) - 34) : 0;
      const excerpt = `${start ? '…' : ''}${record.body.slice(start, start + 148)}${record.body.length > start + 148 ? '…' : ''}`;
      const item = document.createElement('li');
      item.append(makeCard(record.id, record.title, excerpt, record.label));
      fragment.append(item);
    });
    list.replaceChildren(fragment);
    byId('search-status').textContent = matches.length
      ? `${matches.length} ${matches.length === 1 ? 'resultado' : 'resultados'}`
      : 'No encontramos resultados. Prueba con una palabra más corta, como «cuota» o «documentos».';
  }

  function syncIndex() { index.open = !mobile.matches; }
  syncIndex();
  mobile.addEventListener('change', syncIndex);
  document.querySelectorAll('[data-js]').forEach(element => { element.hidden = false; });
  updateProgress();
  renderRoute({ focus: Boolean(location.hash && location.hash !== '#inicio') });

  window.addEventListener('hashchange', () => renderRoute({ focus: true }));
  search.addEventListener('input', renderSearch);
  search.addEventListener('keydown', event => {
    if (event.key === 'Escape' && search.value) {
      event.preventDefault();
      renderRoute();
    } else if (event.key === 'Enter' && activeView === searchView) {
      event.preventDefault();
      focusHeading(byId('search-heading'));
    }
  });
  byId('clear-search').addEventListener('click', () => { renderRoute(); search.focus(); });
  byId('print-manual').addEventListener('click', async () => {
    const button = byId('print-manual');
    button.disabled = true;
    try {
      const images = [...document.querySelectorAll('main figure img')];
      images.forEach(image => { image.loading = 'eager'; });
      await Promise.allSettled(images.map(image => image.decode()));
      window.print();
    } finally {
      button.disabled = false;
    }
  });
  byId('reset-progress').addEventListener('click', () => {
    if (!window.confirm('¿Borrar las etapas completadas de este ejercicio?')) return;
    progress.clear();
    saveProgress();
    steps.find(step => !step.hidden)?.querySelector('input[type=checkbox]').focus();
  });
  steps.forEach(step => step.querySelector('input[type=checkbox]').addEventListener('change', event => {
    if (event.target.checked) progress.add(step.id);
    else progress.delete(step.id);
    saveProgress();
  }));

  document.addEventListener('click', event => {
    const anchor = event.target.closest('a[href^="#"]');
    if (anchor && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      if (anchor.hash === '#manual-content') return;
      if (mobile.matches && anchor.closest('.sidebar')) index.open = false;
      if (anchor.hash === location.hash) {
        event.preventDefault();
        renderRoute({ focus: true });
      }
    }
    const button = event.target.closest('.screenshot-trigger');
    if (!button) return;
    const original = button.closest('figure').querySelector('img');
    const enlarged = screenshotDialog.querySelector('img');
    byId('screenshot-title').textContent = original.alt;
    enlarged.src = original.src;
    enlarged.alt = original.alt;
    screenshotDialog.showModal();
  });
})();
