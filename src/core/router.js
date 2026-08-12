/* Routage par fragment d'URL. Chaque vue a une adresse : un lien
   partagé rouvre le même écran, et le bouton « précédent » du
   navigateur fait ce qu'on attend de lui. */

const routes = new Map();
let notFound = null;
let current = null;
const listeners = new Set();

export function register(path, def) {
  routes.set(path, def);
}

export function setNotFound(def) {
  notFound = def;
}

export function onNavigate(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const currentPath = () => current;

function parse() {
  const raw = location.hash.replace(/^#\/?/, '');
  return raw.split('?')[0] || 'revue';
}

/** Paramètres portés par l'adresse. La période y vit : un lien vers
    « l'entonnoir sur 90 jours » doit pouvoir s'envoyer à un collègue
    et rouvrir exactement le même écran. */
export function params() {
  const raw = location.hash.replace(/^#\/?/, '');
  const q = raw.split('?')[1] || '';
  return Object.fromEntries(new URLSearchParams(q));
}

export function go(path, opts = {}) {
  const { replace = false, query = null } = opts;
  const q = query && Object.keys(query).length
    ? '?' + new URLSearchParams(query).toString()
    : '';
  const url = '#/' + path.replace(/^\/+/, '') + q;
  if (replace) location.replace(url);
  else location.hash = url;
}

/** Met à jour un paramètre sans empiler une entrée d'historique :
    changer de période n'est pas une navigation, et ne doit pas
    piéger le bouton « précédent ». */
export function setParam(key, value) {
  const p = params();
  if (value == null) delete p[key];
  else p[key] = value;
  const q = Object.keys(p).length ? '?' + new URLSearchParams(p).toString() : '';
  history.replaceState(null, '', '#/' + parse() + q);
}

export function start(mount) {
  function render() {
    const path = parse();
    const def = routes.get(path) || notFound;
    if (!def) return;
    current = routes.has(path) ? path : null;

    document.title = `${def.title} · PULSE`;
    mount(def, path);
    for (const fn of listeners) fn(current, def);
  }
  window.addEventListener('hashchange', render);
  render();
  return render;
}

export const all = () => [...routes.entries()];
