/* Formatage — fr-FR partout. Un seul endroit qui décide comment un
   nombre s'écrit, sinon les colonnes ne s'alignent jamais. */

const nf = (opts) => new Intl.NumberFormat('fr-FR', opts);

const F_INT = nf({ maximumFractionDigits: 0 });
const F_1 = nf({ minimumFractionDigits: 1, maximumFractionDigits: 1 });
const F_EUR = nf({ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const F_EUR_2 = nf({ style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const int = (n) => F_INT.format(Math.round(n));
export const dec = (n) => F_1.format(n);
export const eur = (n) => F_EUR.format(Math.round(n));
export const eurCents = (n) => F_EUR_2.format(n);

/** Montant compact pour un axe : 48 210 → « 48,2 k€ ». */
export function eurShort(n) {
  const a = Math.abs(n);
  if (a >= 1e6) return F_1.format(n / 1e6) + ' M€';
  if (a >= 1e4) return F_INT.format(Math.round(n / 1e3)) + ' k€';
  if (a >= 1e3) return F_1.format(n / 1e3) + ' k€';
  return F_INT.format(n) + ' €';
}

/** Entier compact pour un axe : 12 940 → « 12,9 k ». */
export function intShort(n) {
  const a = Math.abs(n);
  if (a >= 1e6) return F_1.format(n / 1e6) + ' M';
  if (a >= 1e4) return F_INT.format(Math.round(n / 1e3)) + ' k';
  if (a >= 1e3) return F_1.format(n / 1e3) + ' k';
  return F_INT.format(n);
}

/** Montant signé — le signe est porté par le texte, pas seulement par
    la couleur (daltonisme, impression, copier-coller). */
export const eurSigned = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + eur(Math.abs(n));
export const intSigned = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + int(Math.abs(n));

/** Pourcentage. Le nombre de décimales est respecté : sur des taux
    de conversion de l'ordre du dixième de pour cent, arrondir à une
    décimale efface justement l'information qu'on vient lire. */
const pctCache = new Map();
function pctFormatter(digits) {
  if (!pctCache.has(digits)) {
    pctCache.set(digits, nf({ minimumFractionDigits: digits, maximumFractionDigits: digits }));
  }
  return pctCache.get(digits);
}

export const pct = (n, digits = 1) => pctFormatter(digits).format(n) + ' %';
export const pctSigned = (n, digits = 1) =>
  (n > 0 ? '+' : n < 0 ? '−' : '') + pct(Math.abs(n), digits);

/** Pourcentage adaptatif : deux décimales sous 1 %, une au-dessus.
    Un taux d'activation de 0,68 % et un taux de rétention de 94,2 %
    n'ont pas besoin de la même précision. */
export const pctAuto = (n) => pct(n, Math.abs(n) < 1 ? 2 : 1);
export const ptsSigned = (n) =>
  (n > 0 ? '+' : n < 0 ? '−' : '') + F_1.format(Math.abs(n)) + ' pt';

export const ratio = (n) => F_1.format(n) + '×';

/** Variation relative entre deux mesures, en %. Renvoie null si la
    base est nulle — « +∞ % » n'informe personne. */
export function change(now, before) {
  if (!before) return null;
  return ((now - before) / Math.abs(before)) * 100;
}

/* ---------- Dates ---------- */
const D_SHORT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const D_LONG = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const D_MONTH = new Intl.DateTimeFormat('fr-FR', { month: 'short', year: '2-digit' });
const D_TIME = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

export const dShort = (d) => D_SHORT.format(d);
export const dLong = (d) => D_LONG.format(d);
export const dMonth = (d) => D_MONTH.format(d).replace('.', '');
export const dTime = (d) => D_TIME.format(d);
export const dISO = (d) => d.toISOString().slice(0, 10);

/** Ancienneté relative, en français, sans dépendance externe. */
export function ago(date, now = new Date()) {
  const s = Math.max(0, (now - date) / 1000);
  if (s < 60) return "à l'instant";
  const m = Math.floor(s / 60);
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.floor(h / 24);
  if (j === 1) return 'hier';
  if (j < 30) return `il y a ${j} j`;
  const mo = Math.floor(j / 30);
  return `il y a ${mo} mois`;
}

/** Échappement — toute donnée passe par là avant d'entrer dans du
    HTML construit à la main. Un nom de société contient parfois « & ». */
export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}
