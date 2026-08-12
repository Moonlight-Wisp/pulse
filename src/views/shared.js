/* Briques communes aux vues. */

import { windows, metrics, bucket, CURRENT_DAY_PARTIAL } from '../data/dataset.js';
import { change, dShort, dMonth, eurShort, intShort } from '../core/format.js';

/** Contexte de rendu : fenêtre courante, fenêtre précédente,
    mesures des deux, et l'étiquetage adapté au grain. */
export function context(rangeId) {
  const w = windows(rangeId);
  const cur = metrics(w.current);
  const prev = metrics(w.previous);
  const buckets = bucket(w.current, w.range.grain);
  const labelOf = (b) =>
    w.range.grain === 'month' ? dMonth(b.label) : dShort(b.label);

  return {
    range: w.range,
    rows: w.current,
    prevRows: w.previous,
    cur,
    prev,
    buckets,
    labels: buckets.map(labelOf),
    /* Le dernier seau est incomplet dès lors que la période en
       cours n'est pas close. */
    partial: CURRENT_DAY_PARTIAL,
    d: (key) => (prev ? change(cur[key], prev[key]) : null),
    /* Écart en points, pour les mesures déjà exprimées en %. */
    pts: (key) => (prev ? cur[key] - prev[key] : null),
  };
}

/** Les six colonnes du pont de réconciliation. Chaque mouvement
    part de là où le précédent s'est arrêté ; les deux totaux sont
    posés au sol. Si la dernière colonne ne tombe pas sur la
    clôture, c'est que le modèle est faux. */
export function bridgeSteps(m) {
  const steps = [];
  let level = m.opening;

  steps.push({
    label: 'Ouverture', from: 0, to: m.opening, delta: m.opening,
    tone: 'base', total: true,
    hint: 'MRR au premier jour de la période',
  });

  const move = (label, amount, tone, hint) => {
    const from = level;
    level += amount;
    steps.push({ label, from, to: level, delta: amount, tone, hint });
  };

  move('Nouveau', m.gained, 'gain', 'Premiers abonnements souscrits');
  move('Expansion', m.expansion, 'gain2', 'Sièges ajoutés et montées en gamme');
  move('Contraction', -m.contraction, 'loss2', 'Sièges retirés et descentes en gamme');
  move('Résiliation', -m.churned, 'loss', 'Abonnements clos sur la période');

  steps.push({
    label: 'Clôture', from: 0, to: m.closing, delta: m.closing,
    tone: 'base', total: true,
    hint: 'MRR au dernier jour de la période',
  });

  return steps;
}

export const fmtEurAxis = (v) => eurShort(v);
export const fmtIntAxis = (v) => intShort(v);
