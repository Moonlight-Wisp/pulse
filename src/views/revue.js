/* ============================================================
   Revue de clôture — l'écran d'ouverture
   ------------------------------------------------------------
   La page ne commence pas par quatre tuiles à courbe : elle
   commence par la réconciliation du MRR, l'artefact du métier.
   Ouverture, quatre mouvements, clôture. C'est la seule figure
   qui répond en une lecture à « le mois tient-il ? ».
   ============================================================ */

import { $, $$ } from '../core/dom.js';
import { card, tile, delta, legend, badge, meter } from '../components/primitives.js';
import { areaChart, bridgeChart, barChart, donutChart } from '../charts/index.js';
import { tokens } from '../charts/theme.js';
import { context, bridgeSteps, fmtEurAxis } from './shared.js';
import {
  eur, eurShort, eurSigned, int, dec, pct, ratio, ago, dTime, esc,
} from '../core/format.js';
import {
  planBreakdown, channelBreakdown, ACTIVITY, ACCOUNTS, STATUS,
} from '../data/dataset.js';
import { go } from '../core/router.js';

export default {
  title: 'Revue de clôture',
  nav: 'Revue',
  eyebrow: 'Le mois tient-il ses engagements, et où décroche-t-il ?',

  render(root, { rangeId }) {
    const c = context(rangeId);
    const m = c.cur;
    const steps = bridgeSteps(m);
    const plans = planBreakdown();
    const channels = channelBreakdown(c.range.days);
    const planTotal = plans.reduce((s, p) => s + p.mrr, 0);

    /* ---- Réconciliation : les quatre mouvements en toutes lettres.
       Le graphique montre la forme, ces lignes donnent les montants. */
    const movements = [
      { label: 'Nouveau', v: m.gained, tone: 'gain', hint: 'premiers abonnements' },
      { label: 'Expansion', v: m.expansion, tone: 'gain', hint: 'sièges ajoutés, montées en gamme' },
      { label: 'Contraction', v: -m.contraction, tone: 'loss', hint: 'sièges retirés, descentes en gamme' },
      { label: 'Résiliation', v: -m.churned, tone: 'loss', hint: 'abonnements clos' },
    ];

    root.innerHTML = `
      <!-- ================= Réconciliation (signature) ================= -->
      <section class="recon" aria-labelledby="recon-title">
        <header class="recon__head">
          <div>
            <h2 class="recon__title" id="recon-title">Réconciliation du revenu récurrent</h2>
            <p class="recon__sub">
              Du MRR d'ouverture au MRR de clôture, par les quatre mouvements.
              ${c.range.title}.
            </p>
          </div>
          <div class="recon__totals">
            <div class="recon__total">
              <span class="recon__total-label">Ouverture</span>
              <span class="recon__total-value">${eur(m.opening)}</span>
            </div>
            <span class="recon__arrow" aria-hidden="true">→</span>
            <div class="recon__total recon__total--end">
              <span class="recon__total-label">Clôture</span>
              <span class="recon__total-value">${eur(m.closing)}</span>
              <span class="recon__total-delta">${eurSigned(m.net)} net</span>
            </div>
          </div>
        </header>

        <div class="recon__body">
          <div class="recon__chart">
            <canvas id="bridge" aria-label="Pont de réconciliation du MRR"></canvas>
          </div>
          <ul class="recon__moves">
            ${movements.map((mv) => `
              <li class="move move--${mv.tone}">
                <span class="move__label">${esc(mv.label)}</span>
                <span class="move__value">${eurSigned(mv.v)}</span>
                <span class="move__hint">${esc(mv.hint)}</span>
              </li>`).join('')}
            <li class="move move--net">
              <span class="move__label">Variation nette</span>
              <span class="move__value">${eurSigned(m.net)}</span>
              <span class="move__hint">soit ${pct((m.net / m.opening) * 100)} du parc d'ouverture</span>
            </li>
          </ul>
        </div>
      </section>

      <!-- ================= Mesures ================= -->
      <section class="tiles" aria-label="Mesures de la période">
        ${tile({
          label: 'Revenu annualisé',
          value: eur(m.arr),
          deltaHtml: delta(c.d('arr'), { title: 'Comparé à la période précédente de même longueur' }),
          sub: `${eur(m.closing)} par mois`,
          hint: 'MRR de clôture × 12. Projection à parc constant, pas une prévision.',
        })}
        ${tile({
          label: 'Rétention nette',
          value: pct(m.nrr),
          deltaHtml: delta(c.pts('nrr'), { unit: 'pt' }),
          sub: 'par mois · ' + (m.nrr >= 100
            ? 'le parc grossit sans vente nouvelle'
            : 'le parc fond sans vente nouvelle'),
          tone: m.nrr >= 100 ? 'good' : 'warn',
          hint: "(ouverture + expansion − contraction − résiliation) ÷ ouverture, calculé par blocs de trente jours puis moyenné géométriquement. Taux mensuel, quelle que soit la période affichée. Au-dessus de 100 %, les clients existants suffisent à croître.",
        })}
        ${tile({
          label: 'Quick ratio',
          value: ratio(m.quickRatio),
          deltaHtml: delta(c.d('quickRatio')),
          sub: `${eur(m.gained + m.expansion)} gagnés pour ${eur(m.contraction + m.churned)} perdus`,
          tone: m.quickRatio >= 4 ? 'good' : m.quickRatio >= 2 ? '' : 'warn',
          hint: '(nouveau + expansion) ÷ (contraction + résiliation). Sous 1, le parc fond. Au-delà de 4, la croissance est saine.',
        })}
        ${tile({
          label: 'Revenu moyen par compte',
          value: eur(m.arpa),
          deltaHtml: delta(c.d('arpa')),
          sub: `${int(m.accounts)} comptes payants`,
          hint: 'MRR de clôture ÷ nombre de comptes payants.',
        })}
        ${tile({
          label: 'Résiliation du revenu',
          value: pct(m.churnRate),
          deltaHtml: delta(c.pts('churnRate'), { unit: 'pt', invert: true }),
          sub: `par mois · ${eur(m.churned)} sortis sur la période`,
          tone: m.churnRate > 4 ? 'warn' : '',
          hint: "MRR résilié ÷ MRR d'ouverture, ramené au mois. Une baisse est une bonne nouvelle : la flèche est verte quand le taux descend.",
        })}
      </section>

      <!-- ================= Courbe MRR ================= -->
      ${card({
        title: 'Trajectoire du revenu récurrent',
        sub: `${c.range.title}, comparés à la période précédente de même longueur`,
        actions: legend([
          { label: 'Période courante', color: 'var(--primary)' },
          { label: 'Période précédente', color: 'var(--axis)', shape: 'dash' },
        ]),
        className: 'card--chart',
        body: `<div class="plot plot--tall"><canvas id="mrr" aria-label="Évolution du MRR"></canvas></div>
          ${c.partial ? `<p class="plot__note">
            <span class="plot__hatch" aria-hidden="true"></span>
            La dernière valeur porte une journée encore en cours : elle montera d'ici ce soir.
          </p>` : ''}`,
      })}

      <div class="grid grid--2">
        ${card({
          title: 'Origine des inscriptions',
          sub: `Comptes créés, ${c.range.title.toLowerCase()}`,
          className: 'card--chart',
          actions: `<a class="link" href="#/acquisition">Coût par canal →</a>`,
          body: `<div class="plot"><canvas id="channels" aria-label="Inscriptions par canal"></canvas></div>`,
        })}

        ${card({
          title: 'Parc par offre',
          sub: 'MRR des comptes actifs, hors essais',
          className: 'card--chart',
          body: `<div class="donut">
            <div class="donut__plot">
              <canvas id="plans" aria-label="Répartition du MRR par offre"></canvas>
              <div class="donut__center">
                <span class="donut__total">${eurShort(planTotal)}</span>
                <span class="donut__caption">MRR facturé</span>
              </div>
            </div>
            <ul class="donut__legend">
              ${plans.map((p, i) => `
                <li>
                  <span class="donut__swatch" style="--sw:var(--seq-${i + 3})" aria-hidden="true"></span>
                  <span class="donut__name">${esc(p.name)}<small>${esc(p.seats)}</small></span>
                  <span class="donut__val">${eur(p.mrr)}</span>
                  <span class="donut__pct">${dec((p.mrr / planTotal) * 100)} %</span>
                </li>`).join('')}
            </ul>
          </div>`,
        })}
      </div>

      <div class="grid grid--wide">
        ${card({
          title: 'Derniers comptes ouverts',
          sub: 'Les huit plus récents',
          actions: `<a class="link" href="#/comptes">Tous les comptes →</a>`,
          body: `<table class="mini">
            <thead><tr>
              <th scope="col">Société</th><th scope="col">Offre</th>
              <th scope="col" class="is-right">MRR</th><th scope="col">État</th>
            </tr></thead>
            <tbody>
              ${ACCOUNTS.slice(0, 8).map((a) => `
                <tr>
                  <td><span class="mini__org">${esc(a.org)}</span><small>${esc(a.contact)}</small></td>
                  <td>${esc(a.plan)}</td>
                  <td class="is-right num">${a.mrr ? eur(a.mrr) : '—'}</td>
                  <td>${badge(STATUS[a.status].label, STATUS[a.status].tone, STATUS[a.status].hint)}</td>
                </tr>`).join('')}
            </tbody>
          </table>`,
        })}

        ${card({
          title: 'Activité du parc',
          sub: `Dernier événement ${ago(ACTIVITY[0].at)}`,
          actions: `<span class="pip" title="Flux rafraîchi en continu"><span class="pip__dot"></span>en direct</span>`,
          body: `<ul class="feed">
            ${ACTIVITY.slice(0, 9).map((e) => `
              <li class="feed__item feed__item--${e.tone}">
                <span class="feed__dot" aria-hidden="true"></span>
                <p class="feed__text"><b>${esc(e.org)}</b> ${esc(e.text)}</p>
                <time class="feed__time" datetime="${e.at.toISOString()}" title="${esc(dTime(e.at))}">${esc(ago(e.at))}</time>
              </li>`).join('')}
          </ul>`,
        })}
      </div>
    `;

    /* ---------- Graphiques ---------- */
    const t = tokens();

    bridgeChart($('#bridge', root), {
      steps,
      yFormat: fmtEurAxis,
      tooltipValue: (v) => eurSigned(v),
    });

    areaChart($('#mrr', root), {
      labels: c.labels,
      series: [
        { label: 'Période courante', data: c.buckets.map((b) => b.mrr) },
        {
          label: 'Période précédente',
          data: c.prevRows.length
            ? c.buckets.map((_, i) => {
              const src = c.prevRows;
              const idx = Math.min(src.length - 1, Math.round((i / (c.buckets.length - 1 || 1)) * (src.length - 1)));
              return src[idx].mrr;
            })
            : [],
          dashed: true,
        },
      ],
      yFormat: fmtEurAxis,
      tooltipValue: eur,
      partialLast: c.partial,
    });

    barChart($('#channels', root), {
      labels: channels.map((ch) => ch.name),
      data: channels.map((ch) => ch.signups),
      colors: t.cat,
      yFormat: (v) => int(v),
      tooltipValue: (v) => `${int(v)} comptes créés`,
    });

    donutChart($('#plans', root), {
      labels: plans.map((p) => p.name),
      data: plans.map((p) => p.mrr),
      colors: [t.seq[2], t.seq[3], t.seq[4], t.seq[5]],
      total: planTotal,
      tooltipValue: eur,
    });
  },
};
