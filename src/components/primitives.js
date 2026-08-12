/* Briques d'interface partagées par les vues. Toutes renvoient du
   HTML sous forme de chaîne, sauf celles qui ont besoin d'écouteurs. */

import { esc, pctSigned, ptsSigned } from '../core/format.js';

/* ------------------------------------------------------------------
   Variation — le sens n'est jamais porté par la seule couleur : il
   y a une flèche, un signe et, au survol, la valeur de comparaison.
   `invert` sert aux mesures où baisser est bon (résiliation, coût).
   ------------------------------------------------------------------ */
export function delta(value, { unit = '%', invert = false, title = '' } = {}) {
  if (value == null || !isFinite(value)) {
    return `<span class="delta delta--none" title="Pas de période de comparaison complète">—</span>`;
  }
  /* Sous le seuil de lisibilité, la variation est plate : afficher
     « −0,0 % » ferait croire à une baisse qui n'existe pas. */
  const flat = Math.abs(value) < 0.05;
  const good = invert ? value <= 0 : value >= 0;
  const tone = flat ? 'flat' : good ? 'up' : 'down';
  const arrow = flat ? '→' : value > 0 ? '↑' : '↓';
  const text = flat
    ? (unit === 'pt' ? '0,0 pt' : '0,0 %')
    : unit === 'pt' ? ptsSigned(value) : pctSigned(value);
  return `<span class="delta delta--${tone}"${title ? ` title="${esc(title)}"` : ''}>
    <span class="delta__arrow" aria-hidden="true">${arrow}</span>${esc(text)}</span>`;
}

/* ------------------------------------------------------------------
   Tuile de mesure. `hint` explique la formule : sur un tableau de
   bord, une mesure qu'on ne sait pas reproduire n'est pas utilisée.
   ------------------------------------------------------------------ */
export function tile({ label, value, sub, deltaHtml, hint, id, tone = '' }) {
  return `<article class="tile${tone ? ` tile--${tone}` : ''}"${id ? ` id="${esc(id)}"` : ''}>
    <header class="tile__head">
      <h3 class="tile__label">${esc(label)}</h3>
      ${hint ? `<button class="hint" type="button" aria-label="Définition de : ${esc(label)}" data-hint="${esc(hint)}">?</button>` : ''}
    </header>
    <p class="tile__value">${value}</p>
    <footer class="tile__foot">
      ${deltaHtml || ''}
      ${sub ? `<span class="tile__sub">${sub}</span>` : ''}
    </footer>
  </article>`;
}

/* ------------------------------------------------------------------
   Carte. `actions` reçoit du HTML déjà construit (boutons, légende).
   ------------------------------------------------------------------ */
export function card({ title, sub, actions = '', body, className = '', id }) {
  return `<section class="card ${className}"${id ? ` id="${esc(id)}"` : ''}>
    ${title
      ? `<header class="card__head">
          <div class="card__titles">
            <h2 class="card__title">${esc(title)}</h2>
            ${sub ? `<p class="card__sub">${sub}</p>` : ''}
          </div>
          ${actions ? `<div class="card__actions">${actions}</div>` : ''}
        </header>`
      : ''}
    <div class="card__body">${body}</div>
  </section>`;
}

/* ------------------------------------------------------------------
   Légende. Obligatoire dès deux séries : l'identité ne doit jamais
   reposer sur la seule couleur.
   ------------------------------------------------------------------ */
export function legend(items) {
  return `<ul class="legend">${items
    .map(
      (i) => `<li class="legend__item">
        <span class="legend__swatch legend__swatch--${i.shape || 'solid'}"
              style="--sw:${i.color}" aria-hidden="true"></span>
        <span>${esc(i.label)}</span>
      </li>`
    )
    .join('')}</ul>`;
}

/* ------------------------------------------------------------------
   Pastille d'état — couleur + point + mot. Trois encodages, donc
   lisible en niveaux de gris comme en daltonisme.
   ------------------------------------------------------------------ */
export function badge(label, tone, title = '') {
  return `<span class="badge badge--${tone}"${title ? ` title="${esc(title)}"` : ''}>
    <span class="badge__dot" aria-hidden="true"></span>${esc(label)}</span>`;
}

/* ------------------------------------------------------------------
   Barre de proportion, utilisée dans les tableaux denses. Le nombre
   reste écrit : la barre est un appui de lecture, pas la donnée.
   ------------------------------------------------------------------ */
export function meter(share, { tone = 'primary', label = '' } = {}) {
  const w = Math.max(0, Math.min(100, share));
  return `<span class="meter" role="img" aria-label="${esc(label || w.toFixed(0) + ' %')}">
    <span class="meter__fill meter__fill--${tone}" style="inline-size:${w}%"></span>
  </span>`;
}

/* ------------------------------------------------------------------
   États. Le chemin heureux ne suffit pas : un tableau de bord passe
   une partie de sa vie à charger, à ne rien avoir à montrer, ou à
   échouer.
   ------------------------------------------------------------------ */
export function skeleton(kind = 'chart') {
  if (kind === 'rows') {
    return `<div class="skeleton skeleton--rows" aria-hidden="true">${'<span></span>'.repeat(8)}</div>`;
  }
  if (kind === 'tiles') {
    return `<div class="skeleton skeleton--tiles" aria-hidden="true">${'<span></span>'.repeat(4)}</div>`;
  }
  return `<div class="skeleton skeleton--chart" aria-hidden="true"></div>`;
}

export function empty({ title, body, action }) {
  return `<div class="state state--empty">
    <p class="state__title">${esc(title)}</p>
    <p class="state__body">${esc(body)}</p>
    ${action ? `<button class="btn btn--ghost" type="button" data-action="${esc(action.action)}">${esc(action.label)}</button>` : ''}
  </div>`;
}

export function failure({ what, why, retry = true }) {
  return `<div class="state state--error" role="alert">
    <p class="state__title">${esc(what)}</p>
    <p class="state__body">${esc(why)}</p>
    ${retry ? `<button class="btn btn--ghost" type="button" data-action="reload">Relancer le calcul</button>` : ''}
  </div>`;
}
