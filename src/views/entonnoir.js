/* Entonnoir — de la visite à l'abonnement payant, étape par étape. */

import { $ } from '../core/dom.js';
import { card, tile, delta } from '../components/primitives.js';
import { areaChart } from '../charts/index.js';
import { tokens } from '../charts/theme.js';
import { funnelSteps } from '../components/funnel.js';
import { context } from './shared.js';
import { funnel } from '../data/dataset.js';
import { int, dec, pct, pctAuto, esc } from '../core/format.js';

export default {
  title: 'Entonnoir d’activation',
  nav: 'Entonnoir',
  eyebrow: 'De la visite au premier paiement — et où se perdent les autres.',

  render(root, { rangeId }) {
    const c = context(rangeId);
    const steps = funnel(c.rows);
    const prevSteps = c.prevRows.length ? funnel(c.prevRows) : null;
    const m = c.cur;

    const last = steps[steps.length - 1];
    const activation = steps.find((s) => s.id === 'rapport');

    root.innerHTML = `
      <section class="tiles tiles--4" aria-label="Mesures de l'entonnoir">
        ${tile({
          label: 'Visiteurs', value: int(m.visitors),
          deltaHtml: delta(c.d('visitors')),
          sub: c.range.title.toLowerCase(),
          hint: 'Visiteurs uniques, toutes sources confondues.',
        })}
        ${tile({
          label: 'Comptes créés', value: int(m.signups),
          deltaHtml: delta(c.d('signups')),
          sub: `${dec(steps[1].share)} % des visiteurs`,
          hint: 'Adresse professionnelle vérifiée.',
        })}
        ${tile({
          label: 'Taux d’activation', value: pctAuto(activation.share),
          sub: 'premier rapport publié',
          hint: "Part des visiteurs qui atteignent le moment où l'outil rend son premier service. C'est la mesure qui prédit le mieux la rétention.",
        })}
        ${tile({
          label: 'Conversion de bout en bout', value: pctAuto(last.share),
          deltaHtml: prevSteps ? delta(((last.share - prevSteps[prevSteps.length - 1].share) / prevSteps[prevSteps.length - 1].share) * 100) : null,
          sub: `${int(last.v)} abonnements payants`,
          hint: 'Visiteurs qui finissent par enregistrer une carte.',
        })}
      </section>

      ${card({
        title: 'Marches de l’entonnoir',
        sub: `${c.range.title} · la longueur des barres est proportionnelle au nombre de comptes`,
        className: 'card--flush',
        body: funnelSteps(steps),
      })}

      <div class="grid grid--2">
        ${card({
          title: 'Conversion dans le temps',
          sub: 'Part des visiteurs devenant clients payants',
          className: 'card--chart',
          body: `<div class="plot"><canvas id="conv" aria-label="Taux de conversion dans le temps"></canvas></div>`,
        })}

        ${card({
          title: 'Volume en haut de l’entonnoir',
          sub: 'Visiteurs et comptes créés, même échelle',
          className: 'card--chart',
          actions: `<ul class="legend">
            <li class="legend__item"><span class="legend__swatch" style="--sw:var(--cat-2)"></span>Visiteurs</li>
            <li class="legend__item"><span class="legend__swatch" style="--sw:var(--cat-1)"></span>Comptes créés</li>
          </ul>`,
          body: `<div class="plot"><canvas id="top" aria-label="Visiteurs et comptes créés"></canvas></div>`,
        })}
      </div>
    `;

    areaChart($('#conv', root), {
      labels: c.labels,
      series: [{
        label: 'Conversion',
        data: c.buckets.map((b) => (b.visitors ? (b.paid / b.visitors) * 100 : 0)),
      }],
      yFormat: (v) => dec(v) + ' %',
      tooltipValue: (v) => dec(v) + ' %',
      partialLast: c.partial,
    });

    const t = tokens();
    areaChart($('#top', root), {
      labels: c.labels,
      series: [
        { label: 'Visiteurs', data: c.buckets.map((b) => b.visitors), color: t.cat[1] },
        { label: 'Comptes créés', data: c.buckets.map((b) => b.signups), color: t.cat[0], fill: false },
      ],
      yFormat: (v) => int(v),
      tooltipValue: int,
      partialLast: c.partial,
    });
  },
};
