/* ============================================================
   Triangle de rétention par cohorte
   ------------------------------------------------------------
   Rendu en <table> et non en canevas : c'est un tableau croisé.
   Le lecteur d'écran doit pouvoir l'annoncer, et la valeur doit
   pouvoir être sélectionnée et copiée.

   La couleur est une rampe séquentielle d'une seule teinte —
   la grandeur est ordonnée, elle n'appelle pas d'arc-en-ciel.
   Le nombre reste écrit dans chaque case : la couleur assiste
   la lecture, elle ne porte pas la donnée.
   ============================================================ */

import { dMonth, int, dec, esc } from '../core/format.js';

/** Une valeur de rétention → un cran de la rampe séquentielle.
    Seuils fixes et non relatifs : d'un mois sur l'autre, la même
    couleur doit vouloir dire la même chose. */
function step(v) {
  if (v >= 90) return 6;
  if (v >= 72) return 5;
  if (v >= 58) return 4;
  if (v >= 46) return 3;
  if (v >= 34) return 2;
  return 1;
}

export function cohortTable(cohorts, { maxPeriods = 12 } = {}) {
  const cols = Math.min(maxPeriods, Math.max(...cohorts.map((c) => c.cells.length)));

  /* Moyenne par colonne — la ligne de synthèse en bas répond à
     « à quoi ressemble un mois M+3 typique ? ». */
  const avg = [];
  for (let m = 0; m < cols; m++) {
    const vals = cohorts.map((c) => c.cells[m]).filter((v) => v != null);
    avg.push(vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null);
  }

  const head = `<thead>
    <tr>
      <th scope="col" class="ct__corner">Cohorte</th>
      <th scope="col" class="ct__size">Comptes</th>
      ${Array.from({ length: cols }, (_, m) => `<th scope="col" class="ct__period">M+${m}</th>`).join('')}
    </tr>
  </thead>`;

  const body = `<tbody>
    ${cohorts.map((c) => `
      <tr>
        <th scope="row" class="ct__label">${esc(dMonth(c.month))}</th>
        <td class="ct__size">${int(c.size)}</td>
        ${Array.from({ length: cols }, (_, m) => {
          const v = c.cells[m];
          if (v == null) {
            /* Case future : la cohorte n'a pas encore atteint ce mois.
               Ce n'est pas une donnée manquante, c'est le temps. */
            return `<td class="ct__cell ct__cell--future" aria-label="Pas encore atteint"><span aria-hidden="true">·</span></td>`;
          }
          return `<td class="ct__cell ct__cell--s${step(v)}"
                      title="${esc(dMonth(c.month))} · M+${m} · ${dec(v)} % des ${int(c.size)} comptes encore actifs">
                    ${dec(v)}<span class="ct__pct" aria-hidden="true"> %</span>
                  </td>`;
        }).join('')}
      </tr>`).join('')}
  </tbody>`;

  const foot = `<tfoot>
    <tr>
      <th scope="row" class="ct__label">Moyenne</th>
      <td class="ct__size">—</td>
      ${avg.map((v) => `<td class="ct__cell ct__cell--avg">${v == null ? '—' : dec(v) + ' %'}</td>`).join('')}
    </tr>
  </tfoot>`;

  return `<div class="ct__scroll">
    <table class="ct">
      <caption class="visually-hidden">
        Rétention par cohorte mensuelle. Chaque ligne est un mois d'arrivée,
        chaque colonne le nombre de mois écoulés depuis l'inscription.
      </caption>
      ${head}${body}${foot}
    </table>
  </div>`;
}

/** Échelle de lecture. Sans elle, la rampe ne veut rien dire. */
export function cohortScale() {
  const bands = [
    ['s1', 'moins de 34 %'],
    ['s2', '34 à 46 %'],
    ['s3', '46 à 58 %'],
    ['s4', '58 à 72 %'],
    ['s5', '72 à 90 %'],
    ['s6', '90 % et plus'],
  ];
  return `<div class="ct__scale">
    <span class="ct__scale-label">Part encore active</span>
    <ul class="ct__scale-bands">
      ${bands.map(([s, label]) =>
        `<li><span class="ct__chip ct__cell--${s}" aria-hidden="true"></span>${esc(label)}</li>`
      ).join('')}
    </ul>
  </div>`;
}
