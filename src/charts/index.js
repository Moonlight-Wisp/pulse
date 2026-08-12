/* Fabriques de graphiques. Chaque vue enregistre ses instances dans
   un registre pour qu'elles soient détruites au changement d'écran :
   sans cela, Chart.js garde des canevas vivants et le survol répond
   sur des graphiques qui ne sont plus à l'écran. */

import Chart from 'chart.js/auto';
import { tokens, tooltipStyle, scales, crosshair, areaFill, hatchPattern } from './theme.js';

Chart.register(crosshair);

const registry = new Set();

export function disposeCharts() {
  for (const c of registry) {
    try { c.destroy(); } catch { /* déjà détruit */ }
  }
  registry.clear();
}

function keep(chart) {
  registry.add(chart);
  return chart;
}

/* ------------------------------------------------------------------
   Courbe d'aire — une ou deux séries (la seconde étant la période
   de comparaison, en pointillés). Jamais deux échelles verticales.
   ------------------------------------------------------------------ */
export function areaChart(canvas, {
  labels,
  series,          // [{ label, data, color?, dashed?, fill? }]
  yFormat,
  tooltipValue = (v) => v,
  tooltipTitle,
  partialLast = false,
}) {
  const t = tokens();
  const datasets = series.map((s, i) => {
    const color = s.color || (i === 0 ? t.primary : t.axis);
    return {
      label: s.label,
      data: s.data,
      borderColor: color,
      borderWidth: s.dashed ? 1.5 : 2,
      borderDash: s.dashed ? [3, 4] : undefined,
      fill: s.fill !== false && !s.dashed,
      backgroundColor: (c) =>
        s.fill === false || s.dashed
          ? 'transparent'
          : areaFill(c.chart.ctx, c.chart.chartArea, t.plotFill, t.plotFill2),
      tension: 0.32,
      pointRadius: 0,
      pointHoverRadius: 4.5,     /* marqueur ≥ 8 px de diamètre */
      pointHoverBackgroundColor: color,
      pointHoverBorderColor: t.surface,
      pointHoverBorderWidth: 2,  /* anneau de surface sur la marque */
      /* La dernière valeur d'une période en cours est incomplète :
         le trait passe en pointillé sur le dernier segment. */
      segment: partialLast && !s.dashed
        ? {
          borderDash: (ctx) =>
            ctx.p1DataIndex === s.data.length - 1 ? [3, 3] : undefined,
        }
        : undefined,
    };
  });

  return keep(new Chart(canvas, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      layout: { padding: { top: 6, right: 2 } },
      plugins: {
        crosshair: { color: t.borderStrong },
        tooltip: tooltipStyle(t, {
          callbacks: {
            title: tooltipTitle || ((items) => items[0].label),
            label: (i) => ` ${i.dataset.label} · ${tooltipValue(i.parsed.y)}`,
          },
        }),
      },
      scales: scales(t, { yFormat }),
    },
  }));
}

/* ------------------------------------------------------------------
   Barres verticales — extrémités arrondies de 4 px ancrées à la
   ligne de base, écart de 2 px entre barres adjacentes.
   ------------------------------------------------------------------ */
export function barChart(canvas, {
  labels,
  data,
  colors,
  yFormat,
  tooltipValue = (v) => v,
  tooltipFooter,
  horizontal = false,
}) {
  const t = tokens();
  return keep(new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors || t.cat,
        hoverBackgroundColor: colors || t.cat,
        borderRadius: { topLeft: 4, topRight: 4, bottomLeft: 0, bottomRight: 0 },
        borderSkipped: horizontal ? 'left' : 'bottom',
        borderColor: t.surface,
        borderWidth: { top: 0, right: 1, bottom: 0, left: 1 }, /* écart de surface */
        maxBarThickness: horizontal ? 22 : 44,
      }],
    },
    options: {
      indexAxis: horizontal ? 'y' : 'x',
      responsive: true,
      plugins: {
        tooltip: tooltipStyle(t, {
          callbacks: {
            label: (i) => ` ${tooltipValue(horizontal ? i.parsed.x : i.parsed.y)}`,
            footer: tooltipFooter,
          },
        }),
      },
      scales: horizontal
        ? {
          x: { ...scales(t, { yFormat, beginAtZero: true }).y },
          y: { ...scales(t).x, grid: { display: false } },
        }
        : scales(t, { yFormat, beginAtZero: true }),
    },
  }));
}

/* ------------------------------------------------------------------
   Barres empilées signées — gains au-dessus de zéro, pertes en
   dessous. Une seule échelle verticale, en euros : deux échelles
   sur un même cadre est l'erreur qui rend un graphique illisible.
   ------------------------------------------------------------------ */
export function stackedBarChart(canvas, { labels, series, yFormat, tooltipValue = (v) => v }) {
  const t = tokens();
  return keep(new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: series.map((s) => ({
        label: s.label,
        data: s.data,
        backgroundColor: s.color,
        hoverBackgroundColor: s.color,
        borderRadius: 2,
        borderColor: t.surface,
        borderWidth: { top: 0, right: 1, bottom: 0, left: 1 },
        maxBarThickness: 34,
      })),
    },
    options: {
      responsive: true,
      plugins: {
        tooltip: tooltipStyle(t, {
          callbacks: { label: (i) => ` ${i.dataset.label} · ${tooltipValue(i.parsed.y)}` },
        }),
      },
      scales: {
        x: { ...scales(t, { xTicks: 8 }).x, stacked: true },
        y: { ...scales(t, { yFormat, yTicks: 6 }).y, stacked: true },
      },
    },
  }));
}

/* ------------------------------------------------------------------
   Pont de réconciliation (waterfall)
   ------------------------------------------------------------------
   L'artefact du métier : on part du MRR d'ouverture, on ajoute les
   gains, on retranche les pertes, on doit tomber sur la clôture.
   Barres flottantes [début, fin] ; les deux colonnes de total sont
   posées au sol pour se distinguer des mouvements.
   ------------------------------------------------------------------ */
/* Lignes de report : elles relient l'arrivée d'une colonne au départ
   de la suivante. Sans elles, les mouvements flottent et la figure
   se lit comme quatre barres sans rapport ; avec elles, on suit le
   chemin de l'ouverture jusqu'à la clôture. */
const bridgeConnectors = {
  id: 'bridgeConnectors',
  afterDatasetsDraw(chart, _args, opts) {
    const steps = opts?.steps;
    if (!steps) return;
    const meta = chart.getDatasetMeta(0);
    const y = chart.scales.y;
    const { ctx } = chart;

    ctx.save();
    ctx.strokeStyle = opts.color;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);

    for (let i = 0; i < steps.length - 1; i++) {
      const a = meta.data[i];
      const b = meta.data[i + 1];
      if (!a || !b) continue;
      const level = y.getPixelForValue(steps[i].to);
      ctx.beginPath();
      ctx.moveTo(a.x + a.width / 2, level);
      ctx.lineTo(b.x - b.width / 2, level);
      ctx.stroke();
    }
    ctx.restore();
  },
};

Chart.register(bridgeConnectors);

export function bridgeChart(canvas, { steps, yFormat, tooltipValue = (v) => v }) {
  const t = tokens();
  const palette = {
    base: t.base,
    gain: t.gain,
    gain2: t.gain2,
    loss: t.loss,
    loss2: t.loss2,
  };

  const labels = steps.map((s) => s.label);
  const data = steps.map((s) => [s.from, s.to]);
  const colors = steps.map((s) => palette[s.tone]);

  return keep(new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        hoverBackgroundColor: colors,
        borderRadius: 3,
        borderColor: t.surface,
        borderWidth: { top: 0, right: 1, bottom: 0, left: 1 },
        maxBarThickness: 56,
      }],
    },
    options: {
      responsive: true,
      interaction: { mode: 'nearest', intersect: true },
      plugins: {
        bridgeConnectors: { steps, color: t.borderStrong },
        crosshair: false,
        tooltip: tooltipStyle(t, {
          callbacks: {
            title: (items) => steps[items[0].dataIndex].label,
            label: (i) => {
              const s = steps[i.dataIndex];
              return ` ${s.total ? 'Encours' : 'Mouvement'} · ${tooltipValue(s.delta)}`;
            },
            footer: (items) => steps[items[0].dataIndex].hint,
          },
        }),
      },
      scales: {
        ...scales(t, { yFormat, beginAtZero: true, xTicks: 8 }),
      },
    },
  }));
}

/* ------------------------------------------------------------------
   Anneau — ici la donnée est *ordinale* (Starter → Enterprise),
   donc rampe séquentielle d'une seule teinte, pas cinq couleurs
   catégorielles. L'ordre porte l'information.
   ------------------------------------------------------------------ */
export function donutChart(canvas, { labels, data, colors, tooltipValue = (v) => v, total }) {
  const t = tokens();
  return keep(new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        borderColor: t.surface,
        borderWidth: 2,          /* écart de surface entre segments */
        hoverOffset: 4,
      }],
    },
    options: {
      responsive: true,
      cutout: '68%',
      interaction: { mode: 'nearest', intersect: true },
      plugins: {
        tooltip: tooltipStyle(t, {
          callbacks: {
            label: (i) =>
              ` ${tooltipValue(i.parsed)} · ${((i.parsed / total) * 100).toFixed(1).replace('.', ',')} %`,
          },
        }),
      },
    },
  }));
}

/* ------------------------------------------------------------------
   Étincelle — pas d'axe, pas d'infobulle. Elle donne une direction,
   pas une valeur ; la valeur est écrite en toutes lettres à côté.
   ------------------------------------------------------------------ */
export function sparkline(canvas, { data, tone = 'primary' }) {
  const t = tokens();
  const color = tone === 'good' ? t.good : tone === 'bad' ? t.bad : t.primary;
  return keep(new Chart(canvas, {
    type: 'line',
    data: {
      labels: data.map((_, i) => i),
      datasets: [{
        data,
        borderColor: color,
        borderWidth: 1.5,
        fill: true,
        backgroundColor: (c) =>
          areaFill(c.chart.ctx, c.chart.chartArea,
            tone === 'primary' ? t.plotFill : 'transparent', 'transparent'),
        tension: 0.35,
        pointRadius: 0,
      }],
    },
    options: {
      responsive: true,
      animation: false,
      events: [],
      plugins: { tooltip: { enabled: false }, crosshair: false },
      scales: { x: { display: false }, y: { display: false } },
    },
  }));
}

export { hatchPattern };
