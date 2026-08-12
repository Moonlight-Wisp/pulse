/* Acquisition — ce que coûte un client, canal par canal. */

import { $ } from '../core/dom.js';
import { card, tile, delta, meter } from '../components/primitives.js';
import { areaChart, barChart } from '../charts/index.js';
import { tokens } from '../charts/theme.js';
import { context } from './shared.js';
import { channelBreakdown } from '../data/dataset.js';
import { eur, int, dec, pct, pctAuto, ratio, esc } from '../core/format.js';

export default {
  title: 'Acquisition',
  nav: 'Acquisition',
  eyebrow: 'Ce que coûte un client, et en combien de temps il se rembourse.',

  render(root, { rangeId }) {
    const c = context(rangeId);
    const m = c.cur;
    const channels = channelBreakdown(c.range.days);

    const spend = channels.reduce((s, ch) => s + ch.spend, 0);
    const won = channels.reduce((s, ch) => s + ch.won, 0);
    /* Le coût par client se calcule sur les canaux qui coûtent de
       l'argent. Diviser la dépense par l'ensemble des clients, y
       compris ceux venus de l'organique, donne un coût flatteur et
       faux — c'est l'erreur classique de ce tableau. */
    const paidChannels = channels.filter((ch) => ch.spend > 0);
    const paidSpend = paidChannels.reduce((s, ch) => s + ch.spend, 0);
    const paidWon = paidChannels.reduce((s, ch) => s + ch.won, 0);
    const cac = paidWon ? paidSpend / paidWon : 0;
    const payback = m.arpa ? cac / m.arpa : 0;
    const ltvRatio = cac ? m.ltv / cac : 0;
    const maxSignups = Math.max(...channels.map((ch) => ch.signups));

    root.innerHTML = `
      <section class="tiles tiles--4" aria-label="Mesures d'acquisition">
        ${tile({
          label: 'Coût d’acquisition', value: eur(cac),
          sub: `${eur(paidSpend)} investis · ${int(paidWon)} clients issus des canaux payants`,
          hint: "Dépense des canaux payants ÷ clients qu'ils ont apportés. L'organique en est exclu : il ne coûte rien en régie, l'y inclure ferait baisser le coût artificiellement.",
        })}
        ${tile({
          label: 'Retour sur investissement', value: ratio(ltvRatio),
          tone: ltvRatio >= 3 ? 'good' : 'warn',
          sub: `valeur vie ${eur(m.ltv)} pour ${eur(cac)} dépensés`,
          hint: 'Valeur vie ÷ coût d’acquisition. En dessous de 3, la croissance s’achète plus cher qu’elle ne rapporte.',
        })}
        ${tile({
          label: 'Délai de remboursement', value: dec(payback) + ' mois',
          tone: payback <= 12 ? 'good' : 'warn',
          sub: `au rythme de ${eur(m.arpa)} par mois`,
          hint: 'Coût d’acquisition ÷ revenu moyen par compte. Durée avant qu’un client ait remboursé ce qu’il a coûté.',
        })}
        ${tile({
          label: 'Conversion visiteur', value: pctAuto(m.conversion),
          deltaHtml: delta(c.d('conversion')),
          sub: `${int(m.visitors)} visiteurs`,
          hint: 'Visiteurs devenus clients payants, toutes sources confondues.',
        })}
      </section>

      ${card({
        title: 'Performance par canal',
        sub: `${c.range.title} · le coût d’acquisition est calculé sur la dépense réelle de la période`,
        className: 'card--flush',
        body: `<div class="tscroll"><table class="mini mini--wide">
          <thead><tr>
            <th scope="col">Canal</th>
            <th scope="col">Volume d’inscriptions</th>
            <th scope="col" class="is-right">Inscriptions</th>
            <th scope="col" class="is-right">Clients gagnés</th>
            <th scope="col" class="is-right">Dépense</th>
            <th scope="col" class="is-right">Coût par client</th>
          </tr></thead>
          <tbody>
            ${channels.map((ch, i) => `
              <tr>
                <td>
                  <span class="swatch-inline" style="--sw:var(--cat-${i + 1})" aria-hidden="true"></span>
                  <span class="mini__org">${esc(ch.name)}</span>
                </td>
                <td class="mini__meter">${meter((ch.signups / maxSignups) * 100, {
                  tone: `cat${i + 1}`, label: `${int(ch.signups)} inscriptions`,
                })}</td>
                <td class="is-right num">${int(ch.signups)}</td>
                <td class="is-right num">${int(ch.won)}</td>
                <td class="is-right num">${ch.spend ? eur(ch.spend) : '—'}</td>
                <td class="is-right num">${ch.spend ? eur(ch.cac) : '<span class="cell-muted">non payant</span>'}</td>
              </tr>`).join('')}
          </tbody>
          <tfoot><tr>
            <th scope="row" colspan="2">Ensemble</th>
            <td class="is-right num">${int(channels.reduce((s, ch) => s + ch.signups, 0))}</td>
            <td class="is-right num">${int(won)}</td>
            <td class="is-right num">${eur(spend)}</td>
            <td class="is-right num">${eur(cac)}<small>sur canaux payants</small></td>
          </tr></tfoot>
        </table></div>`,
      })}

      <div class="grid grid--2">
        ${card({
          title: 'Coût par client selon le canal',
          sub: 'Les canaux sans régie n’apparaissent pas — leur coût n’est pas monétaire',
          className: 'card--chart',
          body: `<div class="plot"><canvas id="cac" aria-label="Coût d'acquisition par canal"></canvas></div>`,
        })}

        ${card({
          title: 'Inscriptions dans le temps',
          sub: 'Tous canaux confondus',
          className: 'card--chart',
          body: `<div class="plot"><canvas id="signups" aria-label="Inscriptions dans le temps"></canvas></div>`,
        })}
      </div>
    `;

    const t = tokens();
    const paid = channels.filter((ch) => ch.spend > 0);

    barChart($('#cac', root), {
      labels: paid.map((ch) => ch.name),
      data: paid.map((ch) => ch.cac),
      colors: paid.map((ch) => t.cat[channels.indexOf(ch)]),
      horizontal: true,
      yFormat: (v) => eur(v),
      tooltipValue: (v) => `${eur(v)} par client gagné`,
    });

    areaChart($('#signups', root), {
      labels: c.labels,
      series: [{ label: 'Comptes créés', data: c.buckets.map((b) => b.signups) }],
      yFormat: (v) => int(v),
      tooltipValue: (v) => `${int(v)} comptes`,
      partialLast: c.partial,
    });
  },
};
