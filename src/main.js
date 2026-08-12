/* ============================================================
   PULSE — amorçage
   ============================================================ */

import './styles/tokens.css';
import './styles/base.css';
import './styles/app.css';

import { $, $$, el, on } from './core/dom.js';
import * as store from './core/store.js';
import * as router from './core/router.js';
import { applyChartDefaults } from './charts/theme.js';
import { disposeCharts } from './charts/index.js';
import { toast } from './components/toast.js';
import * as cmdk from './components/palette.js';
import { openAccount } from './components/account-sheet.js';
import { RANGES, SYNCED_AT, ACCOUNTS, windows, metrics } from './data/dataset.js';
import { ago, dTime, dLong, eur, esc } from './core/format.js';

import revue from './views/revue.js';
import revenus from './views/revenus.js';
import cohortes from './views/cohortes.js';
import entonnoir from './views/entonnoir.js';
import comptes from './views/comptes.js';
import acquisition from './views/acquisition.js';

const VIEWS = { revue, revenus, cohortes, entonnoir, comptes, acquisition };

const ICONS = {
  revue: '<path d="M3 12h3.5l2-6 3.5 12 2.5-7H21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  revenus: '<path d="M4 17l5-5 3.5 3.5L20 8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 8h5v5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  cohortes: '<rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3 9h18M9 9v11M15 9v11" stroke="currentColor" stroke-width="1.4"/>',
  entonnoir: '<path d="M3 5h18l-7 8v6l-4 2v-8L3 5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
  comptes: '<circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3 19a6 6 0 0 1 12 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M17 11a3 3 0 0 0 0-6M18 19a5.6 5.6 0 0 0-2-4.3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  acquisition: '<circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 3.6v3M12 17.4v3M3.6 12h3M17.4 12h3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
};

const NAV_GROUPS = [
  { label: 'Pilotage', items: ['revue', 'revenus'] },
  { label: 'Comportement', items: ['cohortes', 'entonnoir'] },
  { label: 'Parc', items: ['comptes', 'acquisition'] },
];

/* ------------------------------------------------------------------
   Ossature
   ------------------------------------------------------------------ */
function shell() {
  const s = store.get();
  const app = $('#app');

  app.innerHTML = `
    <a class="skip" href="#view">Aller au contenu</a>

    <aside class="nav" id="nav" aria-label="Navigation principale">
      <div class="nav__brand">
        <span class="logo" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M2 12h4l2.5-7 4 15 2.5-8H22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </span>
        <span class="logo__word">Pulse</span>
        <button class="icon-btn nav__close" type="button" id="nav-close" aria-label="Fermer la navigation">
          <svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"/></svg>
        </button>
      </div>

      <nav class="nav__list">
        ${NAV_GROUPS.map((g) => `
          <p class="nav__group">${esc(g.label)}</p>
          ${g.items.map((k) => `
            <a class="nav__item" href="#/${k}" data-route="${k}">
              <svg class="nav__icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>
              <span>${esc(VIEWS[k].nav)}</span>
            </a>`).join('')}
        `).join('')}
      </nav>

      <div class="nav__foot">
        <div class="sync" id="sync">
          <span class="sync__dot" aria-hidden="true"></span>
          <span class="sync__text">
            <b>Données à jour</b>
            <small id="sync-time"></small>
          </span>
        </div>
        <div class="user">
          <span class="user__avatar" aria-hidden="true">MK</span>
          <span class="user__id">
            <b>Michael Kodji</b>
            <small>Direction produit</small>
          </span>
        </div>
      </div>
    </aside>

    <div class="nav__scrim" id="nav-scrim" hidden></div>

    <div class="main">
      <header class="topbar">
        <button class="icon-btn topbar__menu" type="button" id="nav-open" aria-label="Ouvrir la navigation" aria-expanded="false">
          <svg viewBox="0 0 20 20"><path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"/></svg>
        </button>

        <div class="topbar__titles">
          <h1 class="topbar__title" id="view-title"></h1>
          <p class="topbar__eyebrow" id="view-eyebrow"></p>
        </div>

        <div class="topbar__tools">
          <button class="cmdk-trigger" type="button" id="open-cmdk" aria-label="Ouvrir la palette de commandes">
            <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M13.2 13.2 17 17" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
            <span>Rechercher</span>
            <kbd class="kbd">${navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'} K</kbd>
          </button>

          <div class="segmented" role="group" aria-label="Période analysée">
            ${RANGES.map((r) => `
              <button type="button" class="segmented__btn" data-range="${r.id}"
                      aria-pressed="${s.range === r.id}" title="${esc(r.title)}">${esc(r.label)}</button>`).join('')}
          </div>

          <button class="icon-btn" type="button" id="theme" aria-label="Basculer entre thème clair et sombre">
            <svg class="i-sun" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3.4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M15.7 4.3l-1.4 1.4M5.7 14.3l-1.4 1.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
            <svg class="i-moon" viewBox="0 0 20 20" aria-hidden="true"><path d="M17 11.2A7.4 7.4 0 1 1 8.8 3a5.8 5.8 0 0 0 8.2 8.2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>
          </button>

          <button class="btn btn--primary" type="button" id="export-view">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v9m0 0 3.4-3.4M10 12 6.6 8.6M4 16h12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span>Exporter</span>
          </button>
        </div>
      </header>

      <div class="freshness" id="freshness"></div>

      <main class="view" id="view" tabindex="-1"></main>
    </div>
  `;
}

/* ------------------------------------------------------------------
   Bandeau de fraîcheur — la donnée d'un entrepôt n'est jamais à la
   seconde, et la période en cours n'est jamais close. Le taire
   ferait passer un creux d'affichage pour un décrochage réel.
   ------------------------------------------------------------------ */
function paintFreshness() {
  const s = store.get();
  const r = RANGES.find((x) => x.id === s.range);
  const now = new Date();
  $('#freshness').innerHTML = `
    <p class="freshness__item">
      <span class="freshness__key">Période</span>
      ${esc(r.title)}
    </p>
    <p class="freshness__item">
      <span class="freshness__key">Comparaison</span>
      période précédente de même longueur
    </p>
    <p class="freshness__item freshness__item--warn">
      <span class="freshness__key">En cours</span>
      la journée du ${esc(dLong(now))} est incomplète
    </p>
    <p class="freshness__item freshness__item--end">
      <span class="freshness__key">Synchronisation</span>
      <span class="mono">${esc(dTime(SYNCED_AT))}</span> · ${esc(ago(SYNCED_AT))}
    </p>`;
  const st = $('#sync-time');
  if (st) st.textContent = ago(SYNCED_AT);
}

/* ------------------------------------------------------------------
   Rendu d'une vue
   ------------------------------------------------------------------ */
let currentKey = null;

function mountView(def, key) {
  currentKey = key;
  disposeCharts();

  /* Une période présente dans l'adresse fait autorité sur la
     préférence enregistrée : c'est ce qui rend un lien partageable. */
  const urlRange = router.params().periode;
  if (urlRange && urlRange !== store.get().range && RANGES.some((r) => r.id === urlRange)) {
    store.set({ range: urlRange });
    return; // set() déclenche un nouveau rendu
  }

  $('#view-title').textContent = def.title;
  $('#view-eyebrow').textContent = def.eyebrow;

  $$('.nav__item').forEach((a) => {
    const on = a.dataset.route === key;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });

  const view = $('#view');
  view.innerHTML = '';
  paintFreshness();

  try {
    def.render(view, { rangeId: store.get().range });
  } catch (err) {
    console.error('[pulse] rendu de la vue impossible', err);
    view.innerHTML = `<div class="state state--error" role="alert">
      <p class="state__title">Cet écran n'a pas pu être calculé</p>
      <p class="state__body">Le jeu de données est incomplet pour la période choisie. Choisissez une période plus longue, ou relancez le calcul.</p>
      <button class="btn btn--ghost" type="button" onclick="location.reload()">Relancer le calcul</button>
    </div>`;
  }

  /* La période est réinscrite dans l'adresse après chaque rendu :
     les liens de navigation ne la portent pas, elle survit quand
     même au changement d'écran et reste partageable. */
  router.setParam('periode', store.get().range);

  closeNav();
}

function rerender() {
  const def = VIEWS[currentKey];
  if (def) mountView(def, currentKey);
}

/* ------------------------------------------------------------------
   Navigation mobile
   ------------------------------------------------------------------ */
function openNav() {
  document.body.classList.add('nav-open');
  $('#nav-scrim').hidden = false;
  $('#nav-open').setAttribute('aria-expanded', 'true');
}
function closeNav() {
  document.body.classList.remove('nav-open');
  const scrim = $('#nav-scrim');
  if (scrim) scrim.hidden = true;
  $('#nav-open')?.setAttribute('aria-expanded', 'false');
}

/* ------------------------------------------------------------------
   Export de la vue courante — un vrai fichier, pas une notification
   qui fait semblant.
   ------------------------------------------------------------------ */
function exportCurrentView() {
  const s = store.get();
  const w = windows(s.range);
  const m = metrics(w.current);
  const rows = [
    ['Mesure', 'Valeur'],
    ['Écran', VIEWS[currentKey].title],
    ['Période', w.range.title],
    ['MRR ouverture', Math.round(m.opening)],
    ['MRR clôture', Math.round(m.closing)],
    ['Nouveau', Math.round(m.gained)],
    ['Expansion', Math.round(m.expansion)],
    ['Contraction', -Math.round(m.contraction)],
    ['Résiliation', -Math.round(m.churned)],
    ['Variation nette', Math.round(m.net)],
    ['Revenu annualisé', Math.round(m.arr)],
    ['Rétention nette (%)', m.nrr.toFixed(2)],
    ['Rétention brute (%)', m.grr.toFixed(2)],
    ['Quick ratio', m.quickRatio.toFixed(2)],
    ['Revenu moyen par compte', Math.round(m.arpa)],
    ['Comptes payants', m.accounts],
    ['Visiteurs', m.visitors],
    ['Comptes créés', m.signups],
    ['Conversion (%)', m.conversion.toFixed(3)],
  ];
  const csv = rows.map((r) => r.map((v) => {
    const t = String(v);
    return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  }).join(';')).join('\r\n');

  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: `pulse-${currentKey}-${w.range.id}j.csv` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  toast('Export téléchargé', {
    tone: 'good',
    detail: `pulse-${currentKey}-${w.range.id}j.csv · ${w.range.title}`,
  });
}

/* ------------------------------------------------------------------
   Palette de commandes
   ------------------------------------------------------------------ */
function buildCommands() {
  const cmds = [];

  for (const [key, def] of Object.entries(VIEWS)) {
    cmds.push({
      group: 'Aller à',
      label: def.title,
      detail: def.eyebrow,
      icon: '→',
      keywords: key,
      run: () => router.go(key),
    });
  }

  for (const r of RANGES) {
    cmds.push({
      group: 'Période',
      label: `Analyser sur ${r.title.toLowerCase()}`,
      icon: '◷',
      keywords: 'periode ' + r.id,
      run: () => store.set({ range: r.id }),
    });
  }

  cmds.push(
    {
      group: 'Actions',
      label: 'Exporter la vue courante en CSV',
      icon: '↓',
      keywords: 'export csv telecharger',
      run: exportCurrentView,
    },
    {
      group: 'Actions',
      label: 'Basculer le thème clair / sombre',
      icon: '◐',
      keywords: 'theme sombre clair nuit',
      run: () => {
        const next = store.toggleTheme();
        toast(next === 'dark' ? 'Thème sombre' : 'Thème clair');
      },
    }
  );

  /* Les comptes sont cherchables directement : c'est le geste le
     plus fréquent après la navigation. */
  for (const a of ACCOUNTS.slice(0, 80)) {
    cmds.push({
      group: 'Comptes',
      label: a.org,
      detail: `${a.plan} · ${a.mrr ? eur(a.mrr) : 'non facturé'}`,
      icon: '▤',
      keywords: `${a.contact} ${a.id} ${a.country}`,
      run: () => openAccount(a),
    });
  }

  cmdk.setCommands(cmds);
}

/* ------------------------------------------------------------------
   Amorçage
   ------------------------------------------------------------------ */
function boot() {
  shell();
  applyChartDefaults();

  for (const [key, def] of Object.entries(VIEWS)) router.register(key, def);
  router.setNotFound({
    title: 'Écran introuvable',
    nav: '',
    eyebrow: 'Cette adresse ne correspond à aucun écran.',
    render(root) {
      root.innerHTML = `<div class="state state--empty">
        <p class="state__title">Cet écran n'existe pas</p>
        <p class="state__body">L'adresse a peut-être changé. Revenez à la revue de clôture, ou ouvrez la palette de commandes.</p>
        <a class="btn btn--primary" href="#/revue">Revenir à la revue</a>
      </div>`;
    },
  });

  /* --- Contrôles globaux --- */
  on(document, 'click', '[data-range]', (_e, btn) => {
    store.set({ range: btn.dataset.range });
  });

  $('#theme').addEventListener('click', () => store.toggleTheme());
  $('#export-view').addEventListener('click', exportCurrentView);
  $('#open-cmdk').addEventListener('click', () => cmdk.open());
  $('#nav-open').addEventListener('click', openNav);
  $('#nav-close').addEventListener('click', closeNav);
  $('#nav-scrim').addEventListener('click', closeNav);

  /* Bulle d'explication sur les définitions de mesures. */
  on(document, 'click', '[data-hint]', (_e, btn) => {
    toast(btn.closest('.tile')?.querySelector('.tile__label')?.textContent || 'Définition', {
      tone: 'info',
      detail: btn.dataset.hint,
      duration: 7000,
    });
  });

  store.subscribe((s, changed) => {
    if (changed.includes('range')) {
      $$('[data-range]').forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.range === s.range))
      );
      router.setParam('periode', s.range);
    }
    if (changed.includes('range') || changed.includes('theme')) {
      applyChartDefaults();
      rerender();
    }
  });

  buildCommands();
  cmdk.mountShortcut();
  router.start(mountView);

  /* Le bandeau de fraîcheur vieillit tout seul. */
  setInterval(paintFreshness, 30000);
}

boot();
