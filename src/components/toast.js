/* Notifications. Une action sans confirmation laisse un doute :
   chaque action qui produit un effet en dit un mot.

   Transitions plutôt que keyframes — les notifications s'empilent
   vite, et une keyframe interrompue repart de zéro. */

import { el } from '../core/dom.js';

let host = null;

function ensureHost() {
  if (host) return host;
  host = el('div', {
    class: 'toaster',
    role: 'status',
    'aria-live': 'polite',
    'aria-atomic': 'false',
  });
  document.body.append(host);
  return host;
}

export function toast(message, { tone = 'info', detail = '', duration = 4200 } = {}) {
  const root = ensureHost();
  const node = el('div', { class: `toast toast--${tone}`, dataset: { state: 'in' } }, [
    el('div', { class: 'toast__body' }, [
      el('p', { class: 'toast__msg', text: message }),
      detail ? el('p', { class: 'toast__detail', text: detail }) : null,
    ]),
    el('button', {
      class: 'toast__close',
      type: 'button',
      'aria-label': 'Fermer la notification',
      onClick: () => dismiss(),
    }, ['×']),
  ]);

  root.append(node);
  requestAnimationFrame(() => node.setAttribute('data-state', 'open'));

  let timer = setTimeout(dismiss, duration);

  /* Le minuteur se suspend au survol : on ne fait pas disparaître un
     message que la personne est en train de lire. */
  node.addEventListener('pointerenter', () => clearTimeout(timer));
  node.addEventListener('pointerleave', () => {
    timer = setTimeout(dismiss, 1600);
  });

  function dismiss() {
    clearTimeout(timer);
    if (!node.isConnected) return;
    node.setAttribute('data-state', 'out');
    node.addEventListener('transitionend', () => node.remove(), { once: true });
    /* Filet : si la transition ne se déclenche pas (onglet caché),
       on retire quand même. */
    setTimeout(() => node.remove(), 400);
  }

  return dismiss;
}
