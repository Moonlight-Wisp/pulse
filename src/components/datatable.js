/* ============================================================
   Tableau de données
   ------------------------------------------------------------
   Recherche, filtres, tri multi-colonnes, pagination, sélection
   et export. Le composant garde son propre état et ne redessine
   que son corps : trier 150 lignes ne doit pas reconstruire la
   barre d'outils ni perdre le focus du champ de recherche.
   ============================================================ */

import { el, $, $$, on } from '../core/dom.js';
import { esc } from '../core/format.js';
import { toast } from './toast.js';
import { empty } from './primitives.js';

export function dataTable(mount, {
  rows,
  columns,          // [{ key, label, align?, sortable?, render?, csv?, width? }]
  pageSize = 12,
  searchKeys = [],
  searchPlaceholder = 'Rechercher',
  filters = [],     // [{ key, label, options:[{value,label}] }]
  exportName = 'export',
  emptyState,
  onRowClick,
}) {
  const state = {
    q: '',
    sort: { key: columns.find((c) => c.sortable)?.key || columns[0].key, dir: -1 },
    page: 1,
    filters: Object.fromEntries(filters.map((f) => [f.key, 'tous'])),
    selected: new Set(),
  };

  /* ---------- Sélection des lignes ---------- */
  function visible() {
    let out = rows;

    for (const f of filters) {
      const v = state.filters[f.key];
      if (v && v !== 'tous') out = out.filter((r) => String(r[f.key]) === v);
    }

    const q = state.q.trim().toLowerCase();
    if (q) {
      const terms = q.split(/\s+/);
      out = out.filter((r) => {
        const hay = searchKeys.map((k) => String(r[k] ?? '')).join(' ').toLowerCase();
        return terms.every((t) => hay.includes(t));
      });
    }

    const { key, dir } = state.sort;
    out = [...out].sort((a, b) => {
      let x = a[key];
      let y = b[key];
      if (x instanceof Date) { x = x.getTime(); y = y.getTime(); }
      if (typeof x === 'string') {
        return x.localeCompare(y, 'fr', { numeric: true, sensitivity: 'base' }) * dir;
      }
      return (x < y ? -1 : x > y ? 1 : 0) * dir;
    });
    return out;
  }

  /* ---------- Rendu ---------- */
  function renderToolbar() {
    return `<div class="dt__toolbar">
      <label class="field field--search">
        <svg viewBox="0 0 20 20" aria-hidden="true" class="field__icon">
          <circle cx="9" cy="9" r="5.6" fill="none" stroke="currentColor" stroke-width="1.6"/>
          <path d="M13.2 13.2 17 17" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
        </svg>
        <input type="search" class="field__input" data-dt-search
               placeholder="${esc(searchPlaceholder)}"
               aria-label="${esc(searchPlaceholder)}" value="${esc(state.q)}" />
      </label>
      ${filters.map((f) => `
        <label class="field field--select">
          <span class="field__label">${esc(f.label)}</span>
          <select data-dt-filter="${esc(f.key)}" aria-label="Filtrer par ${esc(f.label)}">
            <option value="tous">Tous</option>
            ${f.options.map((o) => `<option value="${esc(o.value)}"${state.filters[f.key] === o.value ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}
          </select>
        </label>`).join('')}
      <div class="dt__toolbar-end">
        <span class="dt__count" data-dt-count aria-live="polite"></span>
        <button class="btn btn--ghost btn--sm" type="button" data-dt-export>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v9m0 0 3.4-3.4M10 12 6.6 8.6M4 16h12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
          Exporter en CSV
        </button>
      </div>
    </div>`;
  }

  function renderHead() {
    return `<thead><tr>
      ${columns.map((c) => {
        const sorted = state.sort.key === c.key;
        const aria = sorted ? (state.sort.dir === 1 ? 'ascending' : 'descending') : 'none';
        return `<th scope="col" class="${c.align === 'right' ? 'is-right' : ''}"
          ${c.width ? `style="width:${c.width}"` : ''}
          ${c.sortable ? `aria-sort="${aria}"` : ''}>
          ${c.sortable
            ? `<button class="dt__sort${sorted ? ' is-active' : ''}" type="button" data-dt-sort="${esc(c.key)}">
                <span>${esc(c.label)}</span>
                <span class="dt__sort-icon" aria-hidden="true">${sorted ? (state.sort.dir === 1 ? '↑' : '↓') : '↕'}</span>
              </button>`
            : `<span>${esc(c.label)}</span>`}
        </th>`;
      }).join('')}
    </tr></thead>`;
  }

  function renderBody(pageRows) {
    if (!pageRows.length) return '';
    return `<tbody>${pageRows.map((r) => `
      <tr data-id="${esc(r.id)}"${onRowClick ? ' tabindex="0" class="is-clickable"' : ''}>
        ${columns.map((c) => `<td class="${c.align === 'right' ? 'is-right' : ''}">${c.render ? c.render(r) : esc(r[c.key] ?? '')}</td>`).join('')}
      </tr>`).join('')}</tbody>`;
  }

  function renderPager(total, pages) {
    if (pages <= 1) return '';
    const from = (state.page - 1) * pageSize + 1;
    const to = Math.min(total, state.page * pageSize);
    return `<div class="dt__pager">
      <p class="dt__range">Lignes <b>${from}</b> à <b>${to}</b> sur <b>${total}</b></p>
      <div class="dt__pager-controls">
        <button class="btn btn--ghost btn--sm" type="button" data-dt-page="prev"
          ${state.page === 1 ? 'disabled aria-disabled="true" title="Vous êtes sur la première page"' : ''}>Précédent</button>
        <span class="dt__page-num">Page ${state.page} / ${pages}</span>
        <button class="btn btn--ghost btn--sm" type="button" data-dt-page="next"
          ${state.page === pages ? 'disabled aria-disabled="true" title="Vous êtes sur la dernière page"' : ''}>Suivant</button>
      </div>
    </div>`;
  }

  function paint(full = true) {
    const list = visible();
    const pages = Math.max(1, Math.ceil(list.length / pageSize));
    state.page = Math.min(state.page, pages);
    const pageRows = list.slice((state.page - 1) * pageSize, state.page * pageSize);

    if (full) {
      mount.innerHTML = `
        ${renderToolbar()}
        <div class="dt__scroll">
          <table class="dt__table">
            ${renderHead()}
            ${renderBody(pageRows)}
          </table>
          ${!list.length ? (emptyState || empty({
            title: 'Aucun compte ne correspond',
            body: 'Élargissez la recherche ou remettez les filtres sur « Tous ».',
            action: { action: 'dt-reset', label: 'Réinitialiser les filtres' },
          })) : ''}
        </div>
        ${renderPager(list.length, pages)}`;
    } else {
      const table = $('.dt__table', mount);
      table.innerHTML = renderHead() + renderBody(pageRows);
      const scroll = $('.dt__scroll', mount);
      const oldEmpty = $('.state--empty', scroll);
      if (oldEmpty) oldEmpty.remove();
      if (!list.length) {
        scroll.insertAdjacentHTML('beforeend', emptyState || empty({
          title: 'Aucun compte ne correspond',
          body: 'Élargissez la recherche ou remettez les filtres sur « Tous ».',
          action: { action: 'dt-reset', label: 'Réinitialiser les filtres' },
        }));
      }
      const pager = $('.dt__pager', mount);
      const html = renderPager(list.length, pages);
      if (pager) pager.outerHTML = html;
      else if (html) mount.insertAdjacentHTML('beforeend', html);
    }

    const count = $('[data-dt-count]', mount);
    if (count) {
      count.textContent = list.length === rows.length
        ? `${rows.length} comptes`
        : `${list.length} sur ${rows.length} comptes`;
    }
    return list;
  }

  /* ---------- Export ---------- */
  function exportCsv() {
    const list = visible();
    if (!list.length) {
      toast('Rien à exporter', {
        tone: 'warn',
        detail: 'La sélection courante ne contient aucune ligne.',
      });
      return;
    }
    const cols = columns.filter((c) => c.csv !== false);
    const cell = (v) => {
      const s = v == null ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
      return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    /* Séparateur point-virgule et BOM : c'est ce qu'attend Excel en
       configuration française. Un CSV qui s'ouvre en une colonne
       n'a servi à personne. */
    const lines = [
      cols.map((c) => cell(c.label)).join(';'),
      ...list.map((r) => cols.map((c) => cell(c.csv ? c.csv(r) : r[c.key])).join(';')),
    ];
    const blob = new Blob(['﻿' + lines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: `${exportName}.csv` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    toast('Export téléchargé', {
      tone: 'good',
      detail: `${list.length} ligne${list.length > 1 ? 's' : ''} · ${exportName}.csv`,
    });
  }

  /* ---------- Écouteurs — délégués, donc ils survivent au repaint ---------- */
  let debounce;
  mount.addEventListener('input', (e) => {
    if (e.target.matches('[data-dt-search]')) {
      clearTimeout(debounce);
      const v = e.target.value;
      debounce = setTimeout(() => {
        state.q = v;
        state.page = 1;
        paint(false);
      }, 140);
    }
  });

  mount.addEventListener('change', (e) => {
    const f = e.target.closest('[data-dt-filter]');
    if (!f) return;
    state.filters[f.dataset.dtFilter] = f.value;
    state.page = 1;
    paint(false);
  });

  on(mount, 'click', '[data-dt-sort]', (_e, btn) => {
    const key = btn.dataset.dtSort;
    state.sort = {
      key,
      dir: state.sort.key === key ? -state.sort.dir : (typeof rows[0]?.[key] === 'string' ? 1 : -1),
    };
    paint(false);
  });

  on(mount, 'click', '[data-dt-page]', (_e, btn) => {
    state.page += btn.dataset.dtPage === 'next' ? 1 : -1;
    paint(false);
    $('.dt__scroll', mount)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });

  on(mount, 'click', '[data-dt-export]', exportCsv);

  on(mount, 'click', '[data-action="dt-reset"]', () => {
    state.q = '';
    for (const f of filters) state.filters[f.key] = 'tous';
    state.page = 1;
    paint(true);
  });

  if (onRowClick) {
    on(mount, 'click', 'tbody tr', (_e, tr) => {
      const row = rows.find((r) => String(r.id) === tr.dataset.id);
      if (row) onRowClick(row);
    });
    /* Le clavier ouvre la ligne comme la souris. */
    on(mount, 'keydown', 'tbody tr', (e, tr) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      const row = rows.find((r) => String(r.id) === tr.dataset.id);
      if (row) onRowClick(row);
    });
  }

  paint(true);
  return { refresh: () => paint(true), exportCsv };
}
