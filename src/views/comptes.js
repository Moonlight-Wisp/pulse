/* Comptes — le tableau complet. C'est l'écran où l'on vient
   chercher une ligne précise, pas une tendance. */

import { $, el } from '../core/dom.js';
import { card, tile, badge, meter, delta } from '../components/primitives.js';
import { dataTable } from '../components/datatable.js';
import { openAccount } from '../components/account-sheet.js';
import { context } from './shared.js';
import { ACCOUNTS, STATUS, PLANS, CHANNELS } from '../data/dataset.js';
import { eur, int, dec, pct, dShort, ago, esc } from '../core/format.js';

export default {
  title: 'Comptes',
  nav: 'Comptes',
  eyebrow: 'Qui paie, qui essaie, qui s’en va.',

  render(root, { rangeId }) {
    const c = context(rangeId);

    const byStatus = (s) => ACCOUNTS.filter((a) => a.status === s).length;
    const atRisk = ACCOUNTS.filter((a) => a.status === 'risque');
    const riskMrr = atRisk.reduce((s, a) => s + a.mrr, 0);
    /* Facturés = actifs + à risque. Un compte à risque paie encore. */
    const paying = byStatus('actif') + atRisk.length;

    root.innerHTML = `
      <section class="tiles tiles--4" aria-label="État du parc">
        ${tile({
          label: 'Comptes payants', value: int(paying),
          deltaHtml: delta(c.d('accounts')),
          sub: `${eur(c.cur.arpa)} en moyenne`,
          hint: 'Comptes avec un abonnement en cours, essais et résiliés exclus. Les comptes à risque paient encore : ils sont comptés ici.',
        })}
        ${tile({
          label: 'Essais en cours', value: int(byStatus('essai')),
          sub: 'non facturés',
          hint: "Comptes créés depuis moins de quatorze jours, sans carte enregistrée.",
        })}
        ${tile({
          label: 'Comptes à risque', value: int(atRisk.length),
          tone: 'warn',
          sub: `${eur(riskMrr)} de MRR exposé`,
          hint: "Usage en baisse marquée sur trente jours. C'est la liste à rappeler cette semaine.",
        })}
        ${tile({
          label: 'Résiliés', value: int(byStatus('resilie')),
          sub: 'sur la totalité de l’historique',
          hint: 'Abonnements clos. Conservés pour le calcul des cohortes.',
        })}
      </section>

      ${card({
        title: 'Tous les comptes',
        sub: 'Recherche par société, contact ou identifiant · tri par colonne · export de la sélection courante',
        className: 'card--flush',
        body: `<div id="accounts-table" class="dt"></div>`,
      })}
    `;

    dataTable($('#accounts-table', root), {
      rows: ACCOUNTS,
      pageSize: 14,
      exportName: 'pulse-comptes',
      searchKeys: ['org', 'contact', 'id', 'plan', 'country'],
      searchPlaceholder: 'Société, contact ou identifiant',
      filters: [
        {
          key: 'plan', label: 'Offre',
          options: PLANS.map((p) => ({ value: p.name, label: p.name })),
        },
        {
          key: 'status', label: 'État',
          options: Object.entries(STATUS).map(([k, v]) => ({ value: k, label: v.label })),
        },
        {
          key: 'channel', label: 'Canal',
          options: CHANNELS.map((ch) => ({ value: ch.name, label: ch.name })),
        },
      ],
      onRowClick: (row) => openAccount(row),
      columns: [
        {
          key: 'org', label: 'Société', sortable: true, width: '25%',
          render: (r) => `<div class="cell-org">
            <span class="cell-org__name">${esc(r.org)}</span>
            <small class="cell-org__meta">${esc(r.contact)} · <span class="mono">${esc(r.id)}</span></small>
          </div>`,
        },
        { key: 'plan', label: 'Offre', sortable: true, render: (r) => esc(r.plan) },
        {
          key: 'seats', label: 'Sièges', sortable: true, align: 'right',
          render: (r) => `<span class="num">${int(r.seats)}</span>`,
        },
        {
          key: 'mrr', label: 'MRR', sortable: true, align: 'right',
          render: (r) => `<span class="num">${r.mrr ? eur(r.mrr) : '—'}</span>`,
          csv: (r) => r.mrr,
        },
        {
          key: 'usage', label: 'Usage', sortable: true, width: '13%',
          render: (r) => `<div class="cell-usage">
            ${meter(r.usage, {
              tone: r.usage >= 60 ? 'good' : r.usage >= 30 ? 'warn' : 'bad',
              label: `Score d'usage ${r.usage} sur 100`,
            })}
            <span class="num">${int(r.usage)}</span>
          </div>`,
          csv: (r) => r.usage,
        },
        {
          key: 'created', label: 'Ouvert le', sortable: true,
          render: (r) => `<span class="mono">${esc(dShort(r.created))}</span>`,
          csv: (r) => r.created,
        },
        {
          key: 'lastSeen', label: 'Vu', sortable: true,
          render: (r) => `<span class="cell-muted">${esc(ago(r.lastSeen))}</span>`,
          csv: (r) => r.lastSeen,
        },
        {
          key: 'status', label: 'État', sortable: true,
          render: (r) => badge(STATUS[r.status].label, STATUS[r.status].tone, STATUS[r.status].hint),
          csv: (r) => STATUS[r.status].label,
        },
      ],
    });
  },
};
