/* ============================================================
   Entonnoir d'activation
   ------------------------------------------------------------
   Barres horizontales alignées à gauche plutôt que le trapèze
   habituel : un trapèze encode la valeur dans une aire, et l'œil
   lit mal les aires. Une longueur se compare, une aire s'estime.

   Chaque marche affiche deux taux distincts, parce qu'ils
   répondent à deux questions différentes :
   — part du départ  : « combien de visiteurs arrivent jusqu'ici ? »
   — passage d'étape : « où est la fuite ? »
   ============================================================ */

import { int, dec, esc } from '../core/format.js';

export function funnelSteps(steps) {
  /* La pire marche est signalée : c'est l'information que l'on
     vient chercher, elle ne doit pas se déduire à l'œil. */
  const worst = steps
    .slice(1)
    .reduce((a, b) => (b.stepShare < a.stepShare ? b : a), steps[1]);

  return `<ol class="fn">
    ${steps.map((s, i) => {
      const isWorst = i > 0 && s.id === worst.id;
      return `<li class="fn__step${isWorst ? ' is-worst' : ''}">
        <div class="fn__meta">
          <span class="fn__rank" aria-hidden="true">${i + 1}</span>
          <div class="fn__names">
            <p class="fn__name">${esc(s.name)}</p>
            <p class="fn__hint">${esc(s.hint)}</p>
          </div>
        </div>

        <div class="fn__track">
          <div class="fn__bar" style="inline-size:${Math.max(1.2, s.share)}%">
            <span class="fn__value">${int(s.v)}</span>
          </div>
        </div>

        <div class="fn__rates">
          <span class="fn__share" title="Part des visiteurs du départ arrivant jusqu'ici">
            ${dec(s.share)} %
          </span>
          ${i === 0
            ? '<span class="fn__drop fn__drop--none">point de départ</span>'
            : `<span class="fn__drop${isWorst ? ' is-worst' : ''}"
                     title="${int(s.lost)} comptes perdus entre « ${esc(steps[i - 1].name)} » et « ${esc(s.name)} »">
                 ${dec(s.stepShare)} % passent
                 <span class="fn__lost">− ${int(s.lost)}</span>
               </span>`}
        </div>
      </li>`;
    }).join('')}
  </ol>
  <p class="fn__verdict">
    La marche la plus coûteuse est <b>${esc(worst.name)}</b> :
    ${int(worst.lost)} comptes s'arrêtent là, soit
    ${dec(100 - worst.stepShare)} % de ceux qui atteignent l'étape précédente.
  </p>`;
}
