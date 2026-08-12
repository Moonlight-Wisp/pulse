/* Pont entre les jetons CSS et Chart.js. Les couleurs ne sont
   jamais écrites en dur ici : elles sont lues sur :root, donc la
   bascule clair/sombre reste pilotée par un seul fichier. */

import Chart from 'chart.js/auto';

export function tokens() {
  const s = getComputedStyle(document.documentElement);
  const v = (k) => s.getPropertyValue(k).trim();
  return {
    text: v('--text'),
    muted: v('--text-muted'),
    subtle: v('--text-subtle'),
    surface: v('--surface'),
    surface2: v('--surface-2'),
    border: v('--border'),
    borderStrong: v('--border-strong'),
    grid: v('--grid'),
    axis: v('--axis'),
    primary: v('--primary'),
    accent: v('--accent'),
    plotFill: v('--plot-fill'),
    plotFill2: v('--plot-fill-2'),
    cat: [v('--cat-1'), v('--cat-2'), v('--cat-3'), v('--cat-4'), v('--cat-5')],
    seq: [v('--seq-1'), v('--seq-2'), v('--seq-3'), v('--seq-4'), v('--seq-5'), v('--seq-6')],
    gain: v('--flow-gain'),
    gain2: v('--flow-gain-2'),
    loss: v('--flow-loss'),
    loss2: v('--flow-loss-2'),
    base: v('--flow-base'),
    good: v('--good'),
    bad: v('--bad'),
    warn: v('--warn'),
    fontUi: v('--font-ui'),
    fontMachine: v('--font-machine'),
  };
}

/** Réglages globaux. Les graduations sont en monospace : ce sont
    des valeurs émises par la machine, pas du texte à lire. */
export function applyChartDefaults() {
  const t = tokens();
  Chart.defaults.font.family = t.fontMachine;
  Chart.defaults.font.size = 10.5;
  Chart.defaults.color = t.axis;
  Chart.defaults.plugins.legend.display = false;
  Chart.defaults.animation.duration = 420;
  Chart.defaults.animation.easing = 'easeOutQuart';
  Chart.defaults.interaction.mode = 'index';
  Chart.defaults.interaction.intersect = false;
  Chart.defaults.maintainAspectRatio = false;
  Chart.defaults.elements.point.hitRadius = 12;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    Chart.defaults.animation = false;
  }
}

/** Infobulle. Le texte porte des jetons de texte, jamais la couleur
    de la série : la pastille à gauche suffit à porter l'identité. */
export function tooltipStyle(t, extra = {}) {
  return {
    enabled: true,
    backgroundColor: t.surface,
    borderColor: t.borderStrong,
    borderWidth: 1,
    titleColor: t.text,
    bodyColor: t.muted,
    footerColor: t.subtle,
    titleFont: { family: t.fontUi, size: 12, weight: '600' },
    bodyFont: { family: t.fontUi, size: 12 },
    footerFont: { family: t.fontUi, size: 11, weight: '400' },
    padding: { top: 9, bottom: 9, left: 11, right: 12 },
    cornerRadius: 6,
    boxPadding: 5,
    usePointStyle: true,
    caretSize: 5,
    displayColors: true,
    ...extra,
  };
}

/** Axes récessifs : pas de bordure, pas de grille verticale, peu de
    graduations. La donnée doit dominer son habillage. */
export function scales(t, { yFormat, xTicks = 6, yTicks = 5, beginAtZero = false } = {}) {
  return {
    x: {
      grid: { display: false },
      border: { display: false },
      ticks: {
        color: t.axis,
        font: { family: t.fontMachine, size: 10.5 },
        maxRotation: 0,
        autoSkip: true,
        maxTicksLimit: xTicks,
        padding: 6,
      },
    },
    y: {
      beginAtZero,
      grid: { color: t.grid, drawTicks: false },
      border: { display: false, dash: [] },
      ticks: {
        color: t.axis,
        font: { family: t.fontMachine, size: 10.5 },
        maxTicksLimit: yTicks,
        padding: 8,
        callback: yFormat || ((v) => v),
      },
    },
  };
}

/** Ligne de visée verticale — repère la position exacte sur l'axe
    du temps pendant la lecture de l'infobulle. */
export const crosshair = {
  id: 'crosshair',
  afterDatasetsDraw(chart, _args, opts) {
    const active = chart.tooltip?.getActiveElements?.() || [];
    if (!active.length) return;
    const { ctx, chartArea } = chart;
    const x = active[0].element.x;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, chartArea.top);
    ctx.lineTo(x, chartArea.bottom);
    ctx.lineWidth = 1;
    ctx.strokeStyle = opts.color || 'rgba(128,128,128,0.45)';
    ctx.stroke();
    ctx.restore();
  },
};

/** Dégradé vertical sous une courbe d'aire. Recréé à chaque rendu
    car il dépend de la hauteur réelle du canevas. */
export function areaFill(ctx, area, from, to) {
  if (!area) return from;
  const g = ctx.createLinearGradient(0, area.top, 0, area.bottom);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  return g;
}

/** Hachure diagonale : marque une période encore incomplète.
    La forme porte l'information, pas seulement la couleur. */
export function hatchPattern(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const g = c.getContext('2d');
  g.strokeStyle = color;
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(-2, 10);
  g.lineTo(10, -2);
  g.moveTo(2, 14);
  g.lineTo(14, 2);
  g.stroke();
  return g.createPattern(c, 'repeat');
}
