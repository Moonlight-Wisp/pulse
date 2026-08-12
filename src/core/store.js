/* État partagé. Un seul objet, un seul canal de notification :
   changer la période doit recalculer toutes les vues, pas seulement
   celle qu'on regarde. */

const KEY = 'pulse.prefs';

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

const saved = load();

const state = {
  range: ['7', '30', '90', '365'].includes(saved.range) ? saved.range : '30',
  compare: saved.compare !== false,
  theme: document.documentElement.getAttribute('data-theme') || 'light',
  density: saved.density === 'compact' ? 'compact' : 'confort',
};

const listeners = new Set();

export const get = () => state;

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function set(patch) {
  const changed = Object.keys(patch).filter((k) => state[k] !== patch[k]);
  if (!changed.length) return;
  Object.assign(state, patch);
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ range: state.range, compare: state.compare, density: state.density })
    );
  } catch {
    /* Navigation privée ou stockage plein : les préférences ne
       survivront pas à la session, l'application fonctionne quand même. */
  }
  for (const fn of listeners) fn(state, changed);
}

export function toggleTheme() {
  const next = state.theme === 'dark' ? 'light' : 'dark';

  /* Les transitions sont coupées le temps de la bascule. Sans cela,
     chaque élément fond vers sa nouvelle couleur à son propre rythme
     et l'écran entier bave pendant 170 ms. Un changement de thème
     doit être net : c'est un basculement, pas une animation. */
  const root = document.documentElement;
  root.classList.add('is-theming');
  root.setAttribute('data-theme', next);
  void root.offsetHeight; // on force le recalcul avant de réactiver
  requestAnimationFrame(() => root.classList.remove('is-theming'));

  try {
    localStorage.setItem('pulse.theme', next);
  } catch { /* idem */ }
  set({ theme: next });
  return next;
}
