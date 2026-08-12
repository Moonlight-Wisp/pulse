/* ============================================================
   Jeu de données PULSE
   ------------------------------------------------------------
   Une seule source. Les mouvements quotidiens de MRR sont tirés
   une fois, puis tout le reste en dérive : le MRR cumulé, les
   cohortes, l'entonnoir, les comptes, l'activité.

   Conséquence voulue : les chiffres se recoupent d'un écran à
   l'autre. Un tableau de bord dont la somme des parties ne fait
   pas le total se voit en dix secondes.

   Générateur déterministe (mulberry32) : deux chargements
   successifs donnent exactement la même chose, donc les captures
   et les comparaisons restent valables.
   ============================================================ */

/* ---------- Aléa reproductible ---------- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = mulberry32(20260811);
const between = (lo, hi) => lo + rnd() * (hi - lo);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const round = (n, p = 0) => {
  const f = 10 ** p;
  return Math.round(n * f) / f;
};

/* ---------- Repères temporels ---------- */
const DAY = 86400000;
const TODAY = (() => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
})();
/** Horodatage de la dernière synchronisation. La donnée d'un
    entrepôt n'est jamais à la seconde ; le dire est plus honnête
    que de laisser croire au temps réel. */
export const SYNCED_AT = new Date(Date.now() - 4 * 60000 - 12000);

const HISTORY = 430; // jours générés, de quoi tenir 12 cohortes mensuelles

/* Panier moyen de référence, utilisé pour convertir un montant de
   MRR nouveau en nombre de clients gagnés. Le vrai panier moyen est
   recalculé plus bas sur le parc réel (ARPA_REF) ; celui-ci ne sert
   qu'à l'amorçage, et les deux restent proches par construction. */
const NOMINAL_ARPA = 276;

/* ---------- Référentiels ---------- */
export const PLANS = [
  { id: 'starter', name: 'Starter', price: 49, seats: '1 à 3 sièges' },
  { id: 'pro', name: 'Pro', price: 190, seats: "jusqu'à 15 sièges" },
  { id: 'scale', name: 'Scale', price: 490, seats: "jusqu'à 60 sièges" },
  { id: 'enterprise', name: 'Enterprise', price: 1450, seats: 'sièges illimités' },
];

export const CHANNELS = [
  { id: 'organique', name: 'Recherche organique', spendPerDay: 0 },
  { id: 'sea', name: 'Régie payante', spendPerDay: 900 },
  { id: 'parrainage', name: 'Parrainage client', spendPerDay: 120 },
  { id: 'contenu', name: 'Contenu et documentation', spendPerDay: 350 },
  { id: 'partenaires', name: 'Places de marché', spendPerDay: 250 },
];

/* Répartition d'acquisition — somme = 1. L'ordre fixe les couleurs. */
const CHANNEL_MIX = [0.37, 0.24, 0.16, 0.14, 0.09];

const COUNTRIES = [
  ['FR', 'France'], ['CI', "Côte d'Ivoire"], ['BE', 'Belgique'], ['CA', 'Canada'],
  ['SN', 'Sénégal'], ['CH', 'Suisse'], ['MA', 'Maroc'], ['DE', 'Allemagne'],
];

/* ============================================================
   1. Mouvements quotidiens — la base de tout
   ============================================================ */
function buildDays() {
  const days = [];
  let mrr = 19400; // MRR au premier jour généré

  for (let i = 0; i < HISTORY; i++) {
    const date = new Date(TODAY.getTime() - (HISTORY - 1 - i) * DAY);
    const dow = date.getDay();
    const weekend = dow === 0 || dow === 6;

    /* Progression : le socle grossit, donc les montants absolus
       grossissent aussi. Une croissance en pourcentage constant
       serait irréaliste sur 14 mois. */
    const maturity = i / HISTORY;
    const scale = 0.55 + maturity * 0.9;

    /* Saisonnalité B2B : le week-end, presque plus rien ne signe.
       Les résiliations, elles, tombent en début de mois. */
    const workFactor = weekend ? 0.18 : 1;
    const dom = date.getDate();
    const billingSpike = dom <= 3 ? 1.9 : dom <= 6 ? 1.25 : 0.85;

    const newMrr = round(between(240, 620) * scale * workFactor);
    const expansionMrr = round(between(90, 260) * scale * workFactor);
    const contractionMrr = round(between(30, 120) * scale * billingSpike);
    const churnedMrr = round(between(70, 240) * scale * billingSpike);

    mrr = Math.max(0, mrr + newMrr + expansionMrr - contractionMrr - churnedMrr);

    /* Trafic et inscriptions. Le nombre de clients gagnés n'est PAS
       tiré au hasard : il se déduit du MRR nouveau du jour, divisé
       par le panier moyen. Sans cela, l'entonnoir annonce des
       centaines de conversions pendant que la réconciliation ne
       montre que quelques milliers d'euros de revenu nouveau — les
       deux écrans se contredisent et tout le tableau perd sa
       crédibilité. */
    const visitors = Math.round(between(900, 1500) * scale * (weekend ? 0.42 : 1));
    const signups = Math.round(visitors * between(0.013, 0.019));
    const trials = Math.round(signups * between(0.55, 0.72));
    const paid = Math.max(0, Math.round(newMrr / NOMINAL_ARPA));

    days.push({
      date,
      newMrr,
      expansionMrr,
      contractionMrr,
      churnedMrr,
      netMrr: newMrr + expansionMrr - contractionMrr - churnedMrr,
      mrr: Math.round(mrr),
      visitors,
      signups,
      trials,
      paid,
      activeUsers: Math.round(mrr * between(0.24, 0.28)),
      dau: Math.round(mrr * between(0.075, 0.093) * (weekend ? 0.55 : 1)),
      sessions: Math.round(visitors * between(1.6, 2.3)),
    });
  }
  return days;
}

export const DAYS = buildDays();

/** La journée en cours est partielle : l'entrepôt n'a pas fini de
    la remplir. On la marque au lieu de faire croire à un décrochage. */
export const CURRENT_DAY_PARTIAL = true;

/* ============================================================
   2. Fenêtres et agrégats
   ============================================================ */
export const RANGES = [
  { id: '7', label: '7 j', days: 7, grain: 'day', title: '7 derniers jours' },
  { id: '30', label: '30 j', days: 30, grain: 'day', title: '30 derniers jours' },
  { id: '90', label: '90 j', days: 90, grain: 'week', title: '90 derniers jours' },
  { id: '365', label: '12 m', days: 365, grain: 'month', title: '12 derniers mois' },
];

export const getRange = (id) => RANGES.find((r) => r.id === id) || RANGES[1];

/** Fenêtre courante et fenêtre précédente de même longueur —
    toute mesure affichée porte sa comparaison. */
export function windows(rangeId) {
  const r = getRange(rangeId);
  const end = DAYS.length;
  const start = Math.max(0, end - r.days);
  const prevStart = Math.max(0, start - r.days);
  return {
    range: r,
    current: DAYS.slice(start, end),
    previous: DAYS.slice(prevStart, start),
  };
}

const sum = (rows, key) => rows.reduce((a, d) => a + d[key], 0);

/* ------------------------------------------------------------------
   Taux de rétention — toujours ramenés au mois
   ------------------------------------------------------------------
   NRR, GRR et résiliation sont des taux *mensuels* par définition.
   Les calculer bêtement sur la fenêtre choisie donne des absurdités
   dès qu'elle dépasse le mois : sur un an, le MRR résilié cumulé
   dépasse le MRR d'ouverture, et l'on obtient une « résiliation de
   205 % » qui ne veut rien dire.

   On découpe donc la fenêtre en blocs de trente jours, on calcule
   chaque bloc contre son propre encours d'ouverture, puis on prend
   la moyenne géométrique — c'est la seule façon de composer des
   taux de survie. Un bloc plus court est ramené à trente jours.
   ------------------------------------------------------------------ */
function monthlyRates(rows) {
  const blocks = [];

  for (let i = 0; i < rows.length; i += 30) {
    const b = rows.slice(i, i + 30);
    if (b.length < 4) break; // trop court pour être significatif
    const opening = b[0].mrr - b[0].netMrr;
    if (opening <= 0) continue;

    const scale = 30 / b.length;
    const expansion = sum(b, 'expansionMrr') * scale;
    const contraction = sum(b, 'contractionMrr') * scale;
    const churned = sum(b, 'churnedMrr') * scale;

    blocks.push({
      nrr: (opening + expansion - contraction - churned) / opening,
      grr: (opening - contraction - churned) / opening,
      churn: churned / opening,
    });
  }

  if (!blocks.length) return { nrr: 0, grr: 0, churn: 0 };

  const geo = (key) =>
    Math.pow(
      blocks.reduce((p, b) => p * Math.max(0.0001, b[key]), 1),
      1 / blocks.length
    );

  return {
    nrr: geo('nrr') * 100,
    grr: geo('grr') * 100,
    churn: (blocks.reduce((s, b) => s + b.churn, 0) / blocks.length) * 100,
  };
}

/** Toutes les mesures d'une fenêtre. Les formules sont celles du
    métier, pas des approximations : NRR, GRR et quick ratio se
    calculent sur le MRR d'ouverture, pas sur la moyenne. */
export function metrics(rows) {
  if (!rows.length) return null;
  const opening = rows[0].mrr - rows[0].netMrr;
  const closing = rows[rows.length - 1].mrr;

  const gained = sum(rows, 'newMrr');
  const expansion = sum(rows, 'expansionMrr');
  const contraction = sum(rows, 'contractionMrr');
  const churned = sum(rows, 'churnedMrr');

  const signups = sum(rows, 'signups');
  const paid = sum(rows, 'paid');
  const visitors = sum(rows, 'visitors');

  /* Le nombre de comptes se déduit du revenu moyen réellement
     observé sur le parc, pas d'une constante écrite en dur : sur la
     fenêtre courante, il retombe exactement sur PAYING_ACCOUNTS. */
  const accounts = Math.round(closing / ARPA_REF);
  const avgDau = sum(rows, 'dau') / rows.length;
  const avgActive = sum(rows, 'activeUsers') / rows.length;
  const rates = monthlyRates(rows);

  return {
    opening,
    closing,
    gained,
    expansion,
    contraction,
    churned,
    net: gained + expansion - contraction - churned,
    arr: closing * 12,
    accounts,
    arpa: closing / Math.max(1, accounts),
    /* Rétention nette du revenu : ce que devient 1 € du parc en un
       mois, expansion comprise. Au-dessus de 100 %, le parc grossit
       sans aucune vente nouvelle. Taux mensuel, quelle que soit la
       fenêtre choisie — voir monthlyRates(). */
    nrr: rates.nrr,
    /* Rétention brute : sans compter l'expansion. Plafonne à 100 %. */
    grr: rates.grr,
    /* Quick ratio : euros gagnés pour un euro perdu sur la fenêtre.
       Sans dimension, il se calcule légitimement sur toute durée.
       Sous 1, le parc fond ; au-dessus de 4, la croissance est saine. */
    quickRatio: contraction + churned ? (gained + expansion) / (contraction + churned) : 0,
    churnRate: rates.churn,
    signups,
    paid,
    visitors,
    conversion: visitors ? (paid / visitors) * 100 : 0,
    signupConversion: signups ? (paid / signups) * 100 : 0,
    dau: avgDau,
    mau: avgActive,
    stickiness: avgActive ? (avgDau / avgActive) * 100 : 0,
    /* Durée de vie estimée = revenu moyen ÷ taux de résiliation
       mensuel. Plafonnée à quarante-huit mois : au-delà, l'estimation
       repose sur une résiliation si faible qu'elle n'est plus fiable. */
    ltv: (() => {
      const monthlyChurn = rates.churn / 100;
      const arpa = closing / Math.max(1, accounts);
      return monthlyChurn > 0.001 ? Math.min(arpa / monthlyChurn, arpa * 48) : arpa * 48;
    })(),
  };
}

/** Regroupe une fenêtre selon le grain (jour, semaine, mois) pour
    que 12 mois ne produisent pas 365 points illisibles. */
export function bucket(rows, grain) {
  if (grain === 'day') {
    return rows.map((d) => ({ ...d, key: d.date.getTime(), label: d.date }));
  }
  const map = new Map();
  for (const d of rows) {
    let k;
    if (grain === 'month') {
      k = `${d.date.getFullYear()}-${d.date.getMonth()}`;
    } else {
      const monday = new Date(d.date);
      monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
      k = monday.getTime();
    }
    if (!map.has(k)) {
      map.set(k, {
        key: k,
        label: grain === 'month'
          ? new Date(d.date.getFullYear(), d.date.getMonth(), 1)
          : new Date(k),
        newMrr: 0, expansionMrr: 0, contractionMrr: 0, churnedMrr: 0, netMrr: 0,
        visitors: 0, signups: 0, trials: 0, paid: 0, sessions: 0,
        mrr: 0, dau: 0, activeUsers: 0, _n: 0,
      });
    }
    const b = map.get(k);
    for (const key of ['newMrr', 'expansionMrr', 'contractionMrr', 'churnedMrr', 'netMrr',
      'visitors', 'signups', 'trials', 'paid', 'sessions']) {
      b[key] += d[key];
    }
    b.mrr = d.mrr;               // le MRR est un stock : on garde la clôture
    b.dau += d.dau;
    b.activeUsers += d.activeUsers;
    b._n++;
  }
  return [...map.values()].map((b) => ({
    ...b,
    dau: Math.round(b.dau / b._n),
    activeUsers: Math.round(b.activeUsers / b._n),
  }));
}

/* ============================================================
   3. Cohortes de rétention
   ============================================================
   Le triangle : chaque ligne est un mois d'arrivée, chaque colonne
   le nombre de mois écoulés. Les cohortes récentes ont moins de
   colonnes — c'est la forme normale, pas une donnée manquante. */
export function cohorts(count = 12) {
  const out = [];
  for (let c = count - 1; c >= 0; c--) {
    const d = new Date(TODAY.getFullYear(), TODAY.getMonth() - c, 1);
    const size = Math.round(between(180, 420) * (1 + (count - c) * 0.05));
    /* Les cohortes récentes retiennent mieux : l'accueil produit a
       été retravaillé. C'est l'histoire que le triangle raconte. */
    const quality = 1 + (count - 1 - c) * 0.012;
    const cells = [];
    for (let m = 0; m <= c; m++) {
      if (m === 0) { cells.push(100); continue; }
      /* Décroissance qui s'aplatit : les survivants du 3e mois
         restent longtemps. */
      const base = 100 * Math.pow(0.855, Math.pow(m, 0.72));
      cells.push(round(Math.min(100, base * quality + between(-2.2, 2.2)), 1));
    }
    out.push({ month: d, size, cells });
  }
  return out;
}

export const COHORTS = cohorts(12);

/* ============================================================
   4. Entonnoir d'activation
   ============================================================
   Étapes réelles du produit, pas « Étape 1 / 2 / 3 ». */
export function funnel(rows) {
  /* Les deux extrémités sont les totaux réels de la période, pas
     des ratios inventés : sinon la première marche de l'entonnoir
     contredit la tuile « Comptes créés » du même écran. Les étapes
     intermédiaires se dérivent du nombre d'inscriptions. */
  const visitors = sum(rows, 'visitors');
  const signups = sum(rows, 'signups');
  const paid = sum(rows, 'paid');

  const steps = [
    { id: 'visite', name: 'Visite du site', hint: 'toutes sources confondues', v: visitors },
    { id: 'compte', name: 'Compte créé', hint: 'adresse professionnelle vérifiée', v: signups },
    { id: 'source', name: 'Première source connectée', hint: 'entrepôt, base ou fichier', v: Math.round(signups * 0.653) },
    { id: 'rapport', name: 'Premier rapport publié', hint: "le moment où l'outil sert", v: Math.round(signups * 0.466) },
    { id: 'equipe', name: 'Collègue invité', hint: 'au moins un second siège actif', v: Math.round(signups * 0.285) },
    { id: 'paye', name: 'Abonnement payant', hint: "fin de l'essai, carte enregistrée", v: paid },
  ];
  return steps.map((s, i) => ({
    ...s,
    share: (s.v / steps[0].v) * 100,
    stepShare: i === 0 ? 100 : (s.v / steps[i - 1].v) * 100,
    lost: i === 0 ? 0 : steps[i - 1].v - s.v,
  }));
}

/* ============================================================
   5. Comptes
   ============================================================ */
const ORGS = [
  'Kora Studio', 'Northpeak', 'Lumo', 'Hachi', 'Fjord Labs', 'Indira', 'Vela',
  'Atelier N', 'Bakou', 'Solstice', 'Marée Haute', 'Cardinal', 'Oryx', 'Palissade',
  'Bureau 14', 'Ténéré', 'Ravel', 'Comptoir Nord', 'Sillon', 'Alizé', 'Basalte',
  'Cadence', 'Delta Sud', 'Ébène', 'Faubourg', 'Granit', 'Halage', 'Ipso',
  'Jonque', 'Klaxon', 'Lisière', 'Mistral', 'Noria', 'Onyx', 'Prisme', 'Quinte',
  'Roseau', 'Sextant', 'Tramontane', 'Ubac', 'Varenne', 'Wagon', 'Xylo', 'Yole', 'Zinc',
];
const FIRST = [
  'Amara', 'Liam', 'Sofia', 'Kenji', 'Noah', 'Priya', 'Mateo', 'Zoé', 'Awa',
  'Hugo', 'Ines', 'Yacine', 'Clara', 'Ravi', 'Elsa', 'Tomás', 'Nadia', 'Björn',
  'Leïla', 'Marc', 'Fatou', 'Enzo', 'Maya', 'Oscar', 'Rania', 'Théo',
];
const LAST = [
  'Diallo', 'Whitfield', 'Marchetti', 'Watanabe', 'Bergström', 'Nair', 'Rossi',
  'Laurent', 'Traoré', 'Meunier', 'Ferrand', 'Benali', 'Vasquez', 'Okafor',
  'Lindqvist', 'Moreau', 'Costa', 'Haddad', 'Novak', 'Petit', 'Sow', 'Girard',
];

/* Le parc n'est pas un échantillon : on génère des comptes jusqu'à
   ce que la somme de leurs abonnements atteigne le MRR de clôture.
   C'est ce qui permet au nombre de comptes affiché sur l'écran
   « Comptes » d'être exactement celui qu'annonce la revue — un
   tableau de bord dont deux écrans se contredisent ne sert à rien. */
function buildAccounts() {
  const target = DAYS[DAYS.length - 1].mrr;
  const rows = [];
  const seen = new Set();
  let billed = 0;

  for (let i = 0; billed < target && i < 2000; i++) {
    let org = pick(ORGS);
    let tries = 0;
    while (seen.has(org) && tries++ < 60) {
      org = pick(ORGS) + ' ' + pick(['SA', 'Group', 'Labs', 'Partners', 'Digital', 'Studio', 'Conseil']);
    }
    if (seen.has(org)) org = `${org} ${i}`;
    seen.add(org);

    const plan = (() => {
      const r = rnd();
      if (r < 0.44) return PLANS[0];
      if (r < 0.76) return PLANS[1];
      if (r < 0.94) return PLANS[2];
      return PLANS[3];
    })();

    const ageDays = Math.floor(between(1, 420));
    const created = new Date(TODAY.getTime() - ageDays * DAY);
    const seats = Math.max(1, Math.round(between(1, plan.price / 22)));
    const mrr = Math.round(plan.price * between(0.9, 1.35));

    /* Statut : cohérent avec l'ancienneté. Un compte créé hier ne
       peut pas être résilié depuis trois mois. */
    const status = (() => {
      if (ageDays < 14) return rnd() < 0.72 ? 'essai' : 'actif';
      const r = rnd();
      if (r < 0.06) return 'resilie';
      if (r < 0.13) return 'risque';
      return 'actif';
    })();

    const usage = status === 'resilie'
      ? round(between(0, 12))
      : status === 'risque'
        ? round(between(8, 34))
        : round(between(38, 99));

    const lastSeen = new Date(
      TODAY.getTime() - (status === 'resilie' ? between(20, 90) : status === 'risque' ? between(6, 26) : between(0, 4)) * DAY
    );

    rows.push({
      id: 'ACC-' + String(4100 + i),
      org,
      contact: `${pick(FIRST)} ${pick(LAST)}`,
      plan: plan.name,
      planId: plan.id,
      seats,
      /* `mrr` est ce qui est réellement facturé : zéro pour un essai
         comme pour un résilié. `mrrBefore` garde le montant du
         contrat, utile pour chiffrer ce qu'on a perdu ou ce qu'on
         gagnerait si l'essai se transformait. */
      mrr: status === 'resilie' || status === 'essai' ? 0 : mrr,
      mrrBefore: mrr,
      created,
      lastSeen,
      status,
      usage,             // score d'usage sur 100
      channel: (() => {
        const r = rnd();
        let acc = 0;
        for (let k = 0; k < CHANNEL_MIX.length; k++) {
          acc += CHANNEL_MIX[k];
          if (r < acc) return CHANNELS[k].name;
        }
        return CHANNELS[0].name;
      })(),
      country: pick(COUNTRIES)[1],
    });

    /* Seuls les comptes facturés comptent dans le parc : un essai
       n'est pas encore du revenu, un résilié n'en est plus. */
    if (status === 'actif' || status === 'risque') billed += mrr;
  }

  /* La boucle s'arrête dès qu'elle franchit la cible : elle la
     dépasse donc de quelques dizaines d'euros. On résorbe l'écart
     sur les comptes facturés les plus gros, jusqu'à retomber
     exactement sur le MRR de clôture. Sans cette étape, la somme
     des offres ne recoupe pas la réconciliation, et c'est le
     premier chiffre qu'un lecteur attentif vérifie. */
  let excess = billed - target;
  if (excess > 0) {
    const billedRows = rows
      .filter((a) => a.status === 'actif' || a.status === 'risque')
      .sort((a, b) => b.mrr - a.mrr);

    for (const row of billedRows) {
      if (excess <= 0) break;
      const cut = Math.min(excess, Math.max(0, row.mrr - 20));
      row.mrr -= cut;
      row.mrrBefore = row.mrr;
      excess -= cut;
    }
  }

  return rows.sort((a, b) => b.created - a.created);
}

export const ACCOUNTS = buildAccounts();

/** Nombre de comptes facturés et revenu moyen observé. Ces deux
    valeurs sont dérivées du parc réel, et ce sont elles qui servent
    de référence partout ailleurs — jamais une constante saisie à la
    main qui finirait par diverger. */
export const PAYING_ACCOUNTS = ACCOUNTS.filter(
  (a) => a.status === 'actif' || a.status === 'risque'
).length;

export const ARPA_REF =
  DAYS[DAYS.length - 1].mrr / Math.max(1, PAYING_ACCOUNTS);

export const STATUS = {
  actif: { label: 'Actif', tone: 'good', hint: 'abonnement en cours' },
  essai: { label: 'Essai', tone: 'info', hint: "période d'essai, non facturé" },
  risque: { label: 'À risque', tone: 'warn', hint: 'usage en baisse sur 30 jours' },
  resilie: { label: 'Résilié', tone: 'bad', hint: 'abonnement clos' },
};

/* ============================================================
   6. Répartition par plan et par canal — dérivées des comptes,
   pas saisies à part. Les totaux se recoupent par construction.
   ============================================================ */
export function planBreakdown() {
  return PLANS.map((p) => {
    /* Comptes facturés seulement : la somme des offres doit tomber
       sur le MRR de clôture, sinon l'anneau raconte autre chose que
       la réconciliation affichée deux cartes plus haut. */
    const rows = ACCOUNTS.filter(
      (a) => a.planId === p.id && (a.status === 'actif' || a.status === 'risque')
    );
    return {
      ...p,
      accounts: rows.length,
      mrr: rows.reduce((s, a) => s + a.mrr, 0),
    };
  });
}

export function channelBreakdown(rangeDays = 30) {
  const rows = DAYS.slice(-rangeDays);
  const totalSignups = sum(rows, 'signups');
  /* Les clients gagnés se répartissent sur les canaux à partir du
     total réel de la période — jamais tirés canal par canal, sinon
     leur somme ne retombe pas sur le chiffre de l'entonnoir. */
  const totalWon = sum(rows, 'paid');

  return CHANNELS.map((c, i) => {
    const signups = Math.round(totalSignups * CHANNEL_MIX[i]);
    const won = Math.round(totalWon * CHANNEL_MIX[i]);
    const spend = c.spendPerDay * rangeDays;
    return {
      ...c,
      signups,
      spend,
      won,
      cac: won ? spend / won : 0,
    };
  });
}

/* ============================================================
   7. Flux d'activité
   ============================================================ */
const EVENT_KINDS = [
  { kind: 'revenu', tone: 'good', verb: (a) => `est passé à l'offre ${a.plan}` },
  { kind: 'revenu', tone: 'good', verb: (a) => `a souscrit l'offre ${a.plan}` },
  { kind: 'usage', tone: 'info', verb: () => 'a connecté un entrepôt BigQuery' },
  { kind: 'usage', tone: 'info', verb: () => 'a publié un rapport partagé' },
  { kind: 'equipe', tone: 'info', verb: (a) => `a invité ${Math.max(2, a.seats - 1)} collègues` },
  { kind: 'risque', tone: 'warn', verb: () => "n'a plus ouvert de rapport depuis 21 jours" },
  { kind: 'perte', tone: 'bad', verb: (a) => `a résilié l'offre ${a.plan}` },
  { kind: 'perte', tone: 'bad', verb: () => 'a réduit de 4 sièges' },
];

export function activity(n = 14) {
  const out = [];
  let t = Date.now() - 90000;
  for (let i = 0; i < n; i++) {
    const a = ACCOUNTS[Math.floor(rnd() * 60)];
    const k = EVENT_KINDS[Math.floor(rnd() * EVENT_KINDS.length)];
    t -= between(4, 55) * 60000;
    out.push({
      at: new Date(t),
      org: a.org,
      contact: a.contact,
      kind: k.kind,
      tone: k.tone,
      text: k.verb(a),
    });
  }
  return out;
}

export const ACTIVITY = activity();
