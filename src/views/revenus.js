/* Revenus — le détail de ce que la revue résume. */

import { $ } from '../core/dom.js';
import { card, tile, delta, legend, meter } from '../components/primitives.js';
import { areaChart, bridgeChart, stackedBarChart } from '../charts/index.js';
import { tokens } from '../charts/theme.js';
import { context, bridgeSteps, fmtEurAxis } from './shared.js';
import { eur, eurSigned, eurShort, int, dec, pct, ratio, esc } from '../core/format.js';
import { planBreakdown, PLANS } from '../data/dataset.js';

export default {
  title: 'Revenus',
  nav: 'Revenus',
  eyebrow: 'D\'où vient l\'euro gagné, et par où part celui qui manque.',

  render(root, { rangeId }) {
    const c = context(rangeId);
    const m = c.cur;
    const plans = planBreakdown();
    const planMrrTotal = plans.reduce((s, p) => s + p.mrr, 0);

    root.innerHTML = `
      <section class="tiles tiles--4" aria-label="Mesures de revenu">
        ${tile({
          label: 'MRR de clôture', value: eur(m.closing),
          deltaHtml: delta(c.d('closing')),
          sub: `${eurSigned(m.net)} sur la période`,
          hint: 'Somme des abonnements actifs au dernier jour.',
        })}
        ${tile({
          label: 'Rétention brute', value: pct(m.grr),
          deltaHtml: delta(c.pts('grr'), { unit: 'pt' }),
          sub: 'par mois · expansion non comptée',
          hint: "(ouverture − contraction − résiliation) ÷ ouverture, ramené au mois. Plafonne à 100 % : c'est la mesure de ce qu'on ne perd pas.",
        })}
        ${tile({
          label: 'Rétention nette', value: pct(m.nrr),
          deltaHtml: delta(c.pts('nrr'), { unit: 'pt' }),
          sub: `écart de ${dec(m.nrr - m.grr)} pt dû à l'expansion`,
          tone: m.nrr >= 100 ? 'good' : 'warn',
          hint: 'Même calcul, expansion comprise. Taux mensuel.',
        })}
        ${tile({
          label: 'Valeur vie client', value: eur(m.ltv),
          deltaHtml: delta(c.d('ltv')),
          sub: `ARPA ${eur(m.arpa)} ÷ résiliation mensuelle`,
          hint: 'Estimation : revenu moyen par compte divisé par le taux de résiliation mensuel. Se dégrade vite si la résiliation remonte.',
        })}
      </section>

      ${card({
        title: 'Réconciliation détaillée',
        sub: `${c.range.title} · les six colonnes doivent se recouper à l'euro près`,
        className: 'card--chart',
        body: `<div class="plot plot--tall"><canvas id="bridge2" aria-label="Pont de réconciliation détaillé"></canvas></div>`,
      })}

      <div class="grid grid--2">
        ${card({
          title: 'Mouvements par période',
          sub: 'Gains au-dessus de zéro, pertes en dessous',
          className: 'card--chart',
          actions: legend([
            { label: 'Nouveau', color: 'var(--flow-gain)' },
            { label: 'Expansion', color: 'var(--flow-gain-2)' },
            { label: 'Contraction', color: 'var(--flow-loss-2)' },
            { label: 'Résiliation', color: 'var(--flow-loss)' },
          ]),
          body: `<div class="plot"><canvas id="moves" aria-label="Mouvements de MRR par période"></canvas></div>`,
        })}

        ${card({
          title: 'Contribution par offre',
          sub: 'Part du MRR facturé et nombre de comptes',
          body: `<div class="tscroll"><table class="mini mini--wide">
            <thead><tr>
              <th scope="col">Offre</th>
              <th scope="col" class="is-right">Comptes</th>
              <th scope="col" class="is-right">MRR</th>
              <th scope="col">Part du parc</th>
            </tr></thead>
            <tbody>
              ${plans.map((p, i) => {
                const share = (p.mrr / planMrrTotal) * 100;
                return `<tr>
                  <td><span class="mini__org">${esc(p.name)}</span><small>${eur(p.price)} par mois · ${esc(p.seats)}</small></td>
                  <td class="is-right num">${int(p.accounts)}</td>
                  <td class="is-right num">${eur(p.mrr)}</td>
                  <td class="mini__meter">
                    ${meter(share, { tone: `seq${i + 3}`, label: `${dec(share)} % du MRR` })}
                    <span class="num">${dec(share)} %</span>
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
            <tfoot><tr>
              <th scope="row">Total</th>
              <td class="is-right num">${int(plans.reduce((s, p) => s + p.accounts, 0))}</td>
              <td class="is-right num">${eur(planMrrTotal)}</td>
              <td></td>
            </tr></tfoot>
          </table></div>`,
        })}
      </div>

      ${card({
        title: 'Revenu moyen par compte',
        sub: 'Le parc monte-t-il en gamme, ou grossit-il seulement en nombre ?',
        className: 'card--chart',
        body: `<div class="plot"><canvas id="arpa" aria-label="Évolution de l'ARPA"></canvas></div>`,
      })}
    `;

    const t = tokens();

    bridgeChart($('#bridge2', root), {
      steps: bridgeSteps(m),
      yFormat: fmtEurAxis,
      tooltipValue: eurSigned,
    });

    /* Mouvements empilés : gains vers le haut, pertes vers le bas. */
    stackedBarChart($('#moves', root), {
      labels: c.labels,
      series: [
        { label: 'Nouveau', data: c.buckets.map((b) => b.newMrr), color: t.gain },
        { label: 'Expansion', data: c.buckets.map((b) => b.expansionMrr), color: t.gain2 },
        { label: 'Contraction', data: c.buckets.map((b) => -b.contractionMrr), color: t.loss2 },
        { label: 'Résiliation', data: c.buckets.map((b) => -b.churnedMrr), color: t.loss },
      ],
      yFormat: fmtEurAxis,
      tooltipValue: eurSigned,
    });

    /* ARPA reconstitué période par période. */
    const arpaSeries = c.buckets.map((b) => b.mrr / Math.max(1, Math.round(b.mrr / 268)));
    areaChart($('#arpa', root), {
      labels: c.labels,
      series: [{ label: 'Revenu moyen par compte', data: arpaSeries }],
      yFormat: fmtEurAxis,
      tooltipValue: eur,
      partialLast: c.partial,
    });
  },
};
