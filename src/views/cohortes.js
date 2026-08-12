/* Cohortes — la question à laquelle aucune moyenne ne répond :
   le produit retient-il mieux qu'il y a un an ? */

import { $ } from '../core/dom.js';
import { card, tile, delta } from '../components/primitives.js';
import { areaChart } from '../charts/index.js';
import { tokens } from '../charts/theme.js';
import { cohortTable, cohortScale } from '../components/cohort.js';
import { context } from './shared.js';
import { COHORTS } from '../data/dataset.js';
import { dec, pct, int, dMonth, esc } from '../core/format.js';

export default {
  title: 'Cohortes',
  nav: 'Cohortes',
  eyebrow: 'Le produit retient-il mieux qu’il y a un an ?',

  render(root, { rangeId }) {
    const c = context(rangeId);

    /* Comparaison des deux extrémités : la cohorte la plus ancienne
       ayant atteint M+3 contre la plus récente l'ayant atteint. */
    const withM3 = COHORTS.filter((x) => x.cells.length > 3);
    const oldest = withM3[0];
    const newest = withM3[withM3.length - 1];
    const m3Gain = newest.cells[3] - oldest.cells[3];

    const m1 = COHORTS.filter((x) => x.cells[1] != null);
    const avgM1 = m1.reduce((s, x) => s + x.cells[1], 0) / m1.length;
    const m6 = COHORTS.filter((x) => x.cells[6] != null);
    const avgM6 = m6.reduce((s, x) => s + x.cells[6], 0) / m6.length;
    const m12 = COHORTS.filter((x) => x.cells[11] != null);
    const avgM12 = m12.length
      ? m12.reduce((s, x) => s + x.cells[11], 0) / m12.length
      : null;

    root.innerHTML = `
      <section class="tiles tiles--4" aria-label="Mesures de rétention">
        ${tile({
          label: 'Rétention à un mois', value: pct(avgM1),
          sub: `moyenne sur ${m1.length} cohortes`,
          hint: "Part des comptes d'une cohorte encore actifs un mois après l'inscription.",
        })}
        ${tile({
          label: 'Rétention à six mois', value: pct(avgM6),
          sub: `moyenne sur ${m6.length} cohortes`,
          hint: 'Même calcul, six mois après.',
        })}
        ${tile({
          label: 'Rétention à un an',
          value: avgM12 == null ? '—' : pct(avgM12),
          sub: avgM12 == null
            ? "aucune cohorte n'a encore douze mois"
            : `moyenne sur ${m12.length} cohorte${m12.length > 1 ? 's' : ''}`,
          hint: 'Se remplira quand les cohortes actuelles auront atteint M+11.',
        })}
        ${tile({
          label: 'Progrès à trois mois',
          value: (m3Gain >= 0 ? '+' : '−') + dec(Math.abs(m3Gain)) + ' pt',
          tone: m3Gain >= 0 ? 'good' : 'warn',
          sub: `${esc(dMonth(newest.month))} contre ${esc(dMonth(oldest.month))}`,
          hint: 'Écart de rétention à M+3 entre la plus récente et la plus ancienne cohorte comparables.',
        })}
      </section>

      ${card({
        title: 'Triangle de rétention',
        sub: "Chaque ligne est un mois d'arrivée, chaque colonne le nombre de mois écoulés depuis l'inscription",
        actions: cohortScale(),
        className: 'card--flush',
        body: cohortTable(COHORTS) + `
          <p class="card__note">
            Les cases vides à droite ne sont pas des données manquantes :
            ces cohortes n'ont pas encore atteint cette ancienneté.
            La lecture utile est verticale — comparer une même colonne
            d'une ligne à l'autre montre si l'accueil produit progresse.
          </p>`,
      })}

      <div class="grid grid--2">
        ${card({
          title: 'Courbes de survie',
          sub: 'Trois cohortes comparées, du premier au dernier mois observé',
          className: 'card--chart',
          actions: `<ul class="legend">
            <li class="legend__item"><span class="legend__swatch" style="--sw:var(--cat-1)"></span>${esc(dMonth(oldest.month))}</li>
            <li class="legend__item"><span class="legend__swatch" style="--sw:var(--cat-2)"></span>${esc(dMonth(withM3[Math.floor(withM3.length / 2)].month))}</li>
            <li class="legend__item"><span class="legend__swatch" style="--sw:var(--cat-3)"></span>${esc(dMonth(newest.month))}</li>
          </ul>`,
          body: `<div class="plot"><canvas id="survival" aria-label="Courbes de survie par cohorte"></canvas></div>`,
        })}

        ${card({
          title: 'Taille des cohortes',
          sub: "Nombre de comptes créés chaque mois — une rétention qui monte sur des cohortes qui rétrécissent n'est pas une bonne nouvelle",
          className: 'card--chart',
          body: `<div class="plot"><canvas id="sizes" aria-label="Taille des cohortes"></canvas></div>`,
        })}
      </div>
    `;

    const t = tokens();
    const mid = withM3[Math.floor(withM3.length / 2)];
    const maxLen = Math.max(oldest.cells.length, mid.cells.length, newest.cells.length);

    areaChart($('#survival', root), {
      labels: Array.from({ length: maxLen }, (_, i) => 'M+' + i),
      series: [
        { label: dMonth(oldest.month), data: oldest.cells, color: t.cat[0], fill: false },
        { label: dMonth(mid.month), data: mid.cells, color: t.cat[1], fill: false },
        { label: dMonth(newest.month), data: newest.cells, color: t.cat[2], fill: false },
      ],
      yFormat: (v) => v + ' %',
      tooltipValue: (v) => dec(v) + ' %',
      tooltipTitle: (items) => `${items[0].label} après inscription`,
    });

    areaChart($('#sizes', root), {
      labels: COHORTS.map((x) => dMonth(x.month)),
      series: [{ label: 'Comptes créés', data: COHORTS.map((x) => x.size) }],
      yFormat: (v) => int(v),
      tooltipValue: (v) => `${int(v)} comptes`,
    });
  },
};
