/* ============================================================
   Palette de commandes (⌘K / Ctrl+K)
   ------------------------------------------------------------
   Aucune animation d'ouverture : c'est une action déclenchée au
   clavier, répétée des dizaines de fois par jour. Une transition
   la ferait paraître lente et déconnectée de la frappe.
   ============================================================ */

import { el, $, $$, trapFocus } from '../core/dom.js';
import { esc } from '../core/format.js';

let root = null;
let items = [];
let filtered = [];
let cursor = 0;
let lastFocus = null;
let releaseTrap = null;

/** Correspondance par sous-séquence : « rvn » trouve « Revenus ».
    Renvoie un score — un début de mot vaut mieux qu'un milieu. */
function score(text, q) {
  if (!q) return 1;
  const t = text.toLowerCase();
  const query = q.toLowerCase();
  if (t.startsWith(query)) return 1000;
  const direct = t.indexOf(query);
  if (direct === 0) return 900;
  if (direct > 0) return 700 - direct;
  let i = 0;
  let s = 0;
  let prev = -1;
  for (const ch of query) {
    const at = t.indexOf(ch, i);
    if (at === -1) return 0;
    s += at === prev + 1 ? 6 : 2;
    prev = at;
    i = at + 1;
  }
  return s;
}

function build() {
  root = el('div', { class: 'cmdk', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Palette de commandes' }, [
    el('div', { class: 'cmdk__scrim', dataset: { close: '1' } }),
    el('div', { class: 'cmdk__panel' }, [
      el('div', { class: 'cmdk__search' }, [
        el('span', { class: 'cmdk__prompt', 'aria-hidden': 'true', text: '⌘' }),
        el('input', {
          class: 'cmdk__input',
          type: 'text',
          placeholder: 'Aller à un écran, lancer une action, chercher un compte…',
          'aria-label': 'Rechercher une commande',
          autocomplete: 'off',
          spellcheck: 'false',
        }),
        el('kbd', { class: 'kbd', text: 'Échap' }),
      ]),
      el('ul', { class: 'cmdk__list', role: 'listbox', 'aria-label': 'Résultats' }),
      el('footer', { class: 'cmdk__foot' }, [
        el('span', { html: '<kbd class="kbd">↑</kbd><kbd class="kbd">↓</kbd> parcourir' }),
        el('span', { html: '<kbd class="kbd">↵</kbd> ouvrir' }),
        el('span', { html: '<kbd class="kbd">Échap</kbd> fermer' }),
      ]),
    ]),
  ]);
  document.body.append(root);

  const input = $('.cmdk__input', root);
  input.addEventListener('input', () => {
    cursor = 0;
    paint(input.value);
  });

  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Home') { e.preventDefault(); cursor = 0; highlight(); }
    else if (e.key === 'End') { e.preventDefault(); cursor = filtered.length - 1; highlight(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(filtered[cursor]); }
  });

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) { close(); return; }
    const li = e.target.closest('[data-idx]');
    if (li) run(filtered[+li.dataset.idx]);
  });

  /* Le survol déplace le curseur : souris et clavier partagent la
     même notion de « sélection courante ». */
  root.addEventListener('pointermove', (e) => {
    const li = e.target.closest('[data-idx]');
    if (li && +li.dataset.idx !== cursor) {
      cursor = +li.dataset.idx;
      highlight();
    }
  });
}

function move(step) {
  if (!filtered.length) return;
  cursor = (cursor + step + filtered.length) % filtered.length;
  highlight();
}

function highlight() {
  const list = $$('.cmdk__item', root);
  list.forEach((n, i) => {
    const on = i === cursor;
    n.classList.toggle('is-active', on);
    n.setAttribute('aria-selected', on ? 'true' : 'false');
    if (on) n.scrollIntoView({ block: 'nearest' });
  });
  const active = list[cursor];
  $('.cmdk__input', root).setAttribute('aria-activedescendant', active ? active.id : '');
}

function paint(q = '') {
  filtered = items
    .map((it) => ({ it, s: Math.max(score(it.label, q), score(it.group || '', q) * 0.4, score(it.keywords || '', q) * 0.6) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s || a.it.order - b.it.order)
    .slice(0, 40)
    .map((r) => r.it);

  const list = $('.cmdk__list', root);

  if (!filtered.length) {
    list.innerHTML = `<li class="cmdk__none">
      <p>Rien ne correspond à « ${esc(q)} »</p>
      <p class="cmdk__none-hint">Cherchez un écran (revenus, cohortes), une action (exporter, thème) ou le nom d'un compte.</p>
    </li>`;
    return;
  }

  let lastGroup = null;
  list.innerHTML = filtered.map((it, i) => {
    const head = it.group !== lastGroup ? `<li class="cmdk__group" role="presentation">${esc(it.group)}</li>` : '';
    lastGroup = it.group;
    return `${head}<li class="cmdk__item${i === cursor ? ' is-active' : ''}"
      id="cmdk-item-${i}" role="option" aria-selected="${i === cursor}" data-idx="${i}">
      <span class="cmdk__icon" aria-hidden="true">${it.icon || '›'}</span>
      <span class="cmdk__label">${esc(it.label)}</span>
      ${it.detail ? `<span class="cmdk__detail">${esc(it.detail)}</span>` : ''}
      ${it.shortcut ? `<kbd class="kbd">${esc(it.shortcut)}</kbd>` : ''}
    </li>`;
  }).join('');
  highlight();
}

function run(item) {
  if (!item) return;
  close();
  /* Fermer d'abord, agir ensuite : si l'action navigue, la palette
     ne doit pas rester ouverte par-dessus le nouvel écran. */
  item.run();
}

export function open() {
  if (!root) build();
  lastFocus = document.activeElement;
  root.hidden = false;
  document.body.classList.add('is-locked');
  const input = $('.cmdk__input', root);
  input.value = '';
  cursor = 0;
  paint('');
  input.focus();
  releaseTrap = trapFocus(root);
}

export function close() {
  if (!root || root.hidden) return;
  root.hidden = true;
  document.body.classList.remove('is-locked');
  releaseTrap?.();
  lastFocus?.focus?.();
}

export const isOpen = () => root && !root.hidden;

export function setCommands(list) {
  items = list.map((it, i) => ({ ...it, order: i }));
}

export function mountShortcut() {
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && k === 'k') {
      e.preventDefault();
      isOpen() ? close() : open();
      return;
    }
    /* « / » ouvre aussi, sauf si l'on est déjà en train de saisir. */
    if (k === '/' && !isOpen() && !/^(input|textarea|select)$/i.test(document.activeElement?.tagName || '')) {
      e.preventDefault();
      open();
    }
  });
}
