/* ============================================================
   Fiche de compte — panneau latéral
   ------------------------------------------------------------
   Ouvert depuis une ligne du tableau. Contrairement à la palette
   de commandes, ce panneau s'anime : il est occasionnel, et le
   glissement dit d'où il vient, donc où il retournera en se
   fermant. Sortie plus rapide que l'entrée.
   ============================================================ */

import { el, $, trapFocus } from '../core/dom.js';
import { badge, meter } from './primitives.js';
import { toast } from './toast.js';
import { STATUS } from '../data/dataset.js';
import { eur, int, dec, dLong, ago, esc } from '../core/format.js';

let host = null;
let lastFocus = null;
let releaseTrap = null;
/* Un seul minuteur, annulable. La version par `transitionend`
   accumulait un écouteur par fermeture : rouvrir la fiche pendant
   qu'une ancienne fermeture était encore en vol la refermait. */
let closeTimer = null;

function ensureHost() {
  if (host) return host;
  host = el('div', {
    class: 'sheet',
    hidden: true,
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': 'sheet-title',
  }, [
    el('div', { class: 'sheet__scrim', dataset: { close: '1' } }),
    el('aside', { class: 'sheet__panel' }),
  ]);
  document.body.append(host);

  host.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) closeAccount();
  });
  host.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeAccount(); }
  });
  return host;
}

export function openAccount(a) {
  const root = ensureHost();
  const panel = $('.sheet__panel', root);
  const st = STATUS[a.status];

  const ageDays = Math.round((Date.now() - a.created) / 86400000);
  const lifetime = a.mrrBefore * Math.max(1, Math.round(ageDays / 30));

  panel.innerHTML = `
    <header class="sheet__head">
      <div>
        <p class="sheet__eyebrow mono">${esc(a.id)}</p>
        <h2 class="sheet__title" id="sheet-title">${esc(a.org)}</h2>
        <p class="sheet__sub">${esc(a.contact)} · ${esc(a.country)}</p>
      </div>
      <button class="icon-btn" type="button" data-close aria-label="Fermer la fiche">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"/></svg>
      </button>
    </header>

    <div class="sheet__status">
      ${badge(st.label, st.tone, st.hint)}
      <span class="sheet__plan">${esc(a.plan)} · ${int(a.seats)} siège${a.seats > 1 ? 's' : ''}</span>
    </div>

    <dl class="sheet__facts">
      <div><dt>MRR courant</dt><dd class="num">${a.mrr ? eur(a.mrr) : '—'}</dd></div>
      <div><dt>Revenu cumulé</dt><dd class="num">${eur(lifetime)}</dd></div>
      <div><dt>Compte ouvert le</dt><dd>${esc(dLong(a.created))}</dd></div>
      <div><dt>Ancienneté</dt><dd>${int(ageDays)} jours</dd></div>
      <div><dt>Dernière activité</dt><dd>${esc(ago(a.lastSeen))}</dd></div>
      <div><dt>Canal d'origine</dt><dd>${esc(a.channel)}</dd></div>
    </dl>

    <section class="sheet__block">
      <h3 class="sheet__block-title">Score d'usage</h3>
      <div class="sheet__usage">
        ${meter(a.usage, {
          tone: a.usage >= 60 ? 'good' : a.usage >= 30 ? 'warn' : 'bad',
          label: `Score d'usage ${a.usage} sur 100`,
        })}
        <span class="num">${int(a.usage)} / 100</span>
      </div>
      <p class="sheet__note">
        ${a.usage >= 60
          ? "Usage régulier sur les trente derniers jours. Rien à signaler."
          : a.usage >= 30
            ? "Usage en retrait. Un contact avant la prochaine échéance limiterait le risque."
            : "Presque plus d'activité. Le renouvellement est compromis en l'état."}
      </p>
    </section>

    <footer class="sheet__foot">
      <button class="btn btn--primary" type="button" data-sheet-action="contact">
        Écrire au contact
      </button>
      <button class="btn btn--ghost" type="button" data-sheet-action="export">
        Exporter la fiche
      </button>
    </footer>
  `;

  panel.querySelectorAll('[data-sheet-action]').forEach((b) => {
    b.addEventListener('click', () => {
      const act = b.dataset.sheetAction;
      if (act === 'contact') {
        toast('Brouillon ouvert', {
          tone: 'info',
          detail: `Message à ${a.contact} — ${a.org}`,
        });
      } else {
        toast('Fiche exportée', { tone: 'good', detail: `${a.id}.csv` });
      }
    });
  });

  clearTimeout(closeTimer);
  lastFocus = document.activeElement;
  root.hidden = false;
  document.body.classList.add('is-locked');

  /* Un reflow forcé avant de poser l'état ouvert : le navigateur
     enregistre la position de départ, donc la transition part bien
     de la droite au lieu d'apparaître d'un coup. */
  void root.offsetHeight;
  root.setAttribute('data-state', 'open');

  releaseTrap = trapFocus(root);
  $('[data-close]', panel)?.focus();
}

export function closeAccount() {
  if (!host || host.hidden) return;
  host.removeAttribute('data-state');
  releaseTrap?.();
  document.body.classList.remove('is-locked');
  clearTimeout(closeTimer);
  closeTimer = setTimeout(() => { host.hidden = true; }, 260);
  lastFocus?.focus?.();
}
