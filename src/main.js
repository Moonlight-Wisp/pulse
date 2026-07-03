import Chart from 'chart.js/auto';

Chart.defaults.font.family = "'Plus Jakarta Sans', system-ui, sans-serif";
Chart.defaults.font.size = 12;
Chart.defaults.plugins.legend.display = false;

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const eur = (n) => '€' + Math.round(n).toLocaleString('fr-FR');
const fmt = (n) => n.toLocaleString('fr-FR');

function theme() {
  const s = getComputedStyle(document.documentElement);
  const v = (k) => s.getPropertyValue(k).trim();
  return {
    ink: v('--ink'), ink2: v('--ink-2'), ink3: v('--ink-3'),
    grid: v('--grid'), surface: v('--surface'), border: v('--border-strong'),
    fill: v('--chart-fill'),
    ramp: [v('--d1'), v('--d2'), v('--d3'), v('--d4'), v('--d5')],
    brand: v('--brand'), brand2: v('--brand-2'),
    pos: v('--pos'), neg: v('--neg'),
  };
}

// deterministic pseudo-random walk so data is stable across re-renders
function walk(n, end, vol, trend, seed) {
  let x = seed * 9301 + 49297;
  const rnd = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
  const arr = []; let val = end - trend * n * 0.5;
  for (let i = 0; i < n; i++) { val += trend + (rnd() - 0.5) * vol; arr.push(Math.max(0, val)); }
  const diff = end - arr[n - 1]; // land exactly on `end`
  return arr.map((v, i) => v + diff * (i / (n - 1)));
}

/* ---------- data ---------- */
const KPI = {
  7:  { mrr: [48210, 3.1], users: [12940, 1.8], conv: [4.7, 0.4], churn: [1.9, -0.2] },
  30: { mrr: [48210, 9.4], users: [12940, 6.2], conv: [4.7, 0.9], churn: [1.9, -0.5] },
  90: { mrr: [48210, 27.5], users: [12940, 18.3], conv: [4.7, 1.4], churn: [1.9, -0.8] },
};
const dataCache = {};
function build(r) {
  if (dataCache[r]) return dataCache[r];
  const n = +r;
  const labels = Array.from({ length: n }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (n - 1 - i));
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  });
  const d = {
    labels,
    mrrNet: walk(n, 48210, 900, 380 / (n / 30), 3),
    mrrPrev: walk(n, 44050, 900, 300 / (n / 30), 7),
    sparks: {
      mrr: walk(n, 48210, 700, 300, 11),
      users: walk(n, 12940, 260, 150, 13),
      conv: walk(n, 4.7, 0.25, 0.03, 17),
      churn: walk(n, 1.9, 0.18, -0.02, 19),
    },
  };
  dataCache[r] = d; return d;
}

const CHANNELS = { labels: ['Organique', 'Ads payantes', 'Referral', 'Content', 'Social'], values: [1840, 1320, 760, 540, 410] };
const PLANS = { labels: ['Starter', 'Pro', 'Scale', 'Enterprise'], values: [5210, 4180, 2740, 810] };
const ROWS = [
  { name: 'Amara Diallo', org: 'Kora Studio', plan: 'Scale', mrr: 490, date: '2026-06-30', status: 'active' },
  { name: 'Liam Whitfield', org: 'Northpeak', plan: 'Pro', mrr: 190, date: '2026-06-29', status: 'trial' },
  { name: 'Sofia Marchetti', org: 'Lumo', plan: 'Enterprise', mrr: 1450, date: '2026-06-29', status: 'active' },
  { name: 'Kenji Watanabe', org: 'Hachi', plan: 'Pro', mrr: 190, date: '2026-06-28', status: 'active' },
  { name: 'Noah Bergström', org: 'Fjord', plan: 'Starter', mrr: 49, date: '2026-06-28', status: 'churned' },
  { name: 'Priya Nair', org: 'Indira', plan: 'Scale', mrr: 490, date: '2026-06-27', status: 'active' },
  { name: 'Mateo Rossi', org: 'Vela', plan: 'Pro', mrr: 190, date: '2026-06-27', status: 'trial' },
  { name: 'Zoé Laurent', org: 'Atelier N', plan: 'Starter', mrr: 49, date: '2026-06-26', status: 'active' },
];
const FEED = [
  { c: 0, t: '2 min', s: 'Sofia Marchetti', p: "a souscrit l'offre Enterprise" },
  { c: 1, t: '14 min', s: 'Hachi', p: 'a connecté l\'intégration Slack' },
  { c: 3, t: '38 min', s: 'Noah Bergström', p: 'a résilié son abonnement Starter' },
  { c: 2, t: '1 h', s: 'Objectif MRR', p: '48 000 € franchis ce mois-ci' },
  { c: 4, t: '2 h', s: 'Mateo Rossi', p: 'a démarré un essai Pro' },
  { c: 0, t: '3 h', s: 'Amara Diallo', p: 'est passée à l\'offre Scale' },
];

/* ---------- charts ---------- */
let charts = {};
const destroy = () => { Object.values(charts).forEach((c) => c && c.destroy()); charts = {}; };

function baseScales(t, { xTicks = 6 } = {}) {
  return {
    x: { grid: { display: false }, border: { display: false }, ticks: { color: t.ink3, font: { size: 11 }, maxTicksLimit: xTicks, maxRotation: 0 } },
    y: { grid: { color: t.grid }, border: { display: false }, ticks: { color: t.ink3, font: { size: 11 }, maxTicksLimit: 5 } },
  };
}
function tooltip(t) {
  return { backgroundColor: t.surface, borderColor: t.border, borderWidth: 1, titleColor: t.ink, bodyColor: t.ink2, padding: 10, cornerRadius: 8, boxPadding: 4, usePointStyle: true, titleFont: { weight: '600' } };
}

function spark(el, arr) {
  const t = theme();
  const ctx = el.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 44);
  g.addColorStop(0, t.fill); g.addColorStop(1, 'transparent');
  charts['sp_' + el.dataset.spark] = new Chart(el, {
    type: 'line',
    data: { labels: arr.map((_, i) => i), datasets: [{ data: arr, borderColor: t.brand, backgroundColor: g, borderWidth: 1.75, fill: true, tension: 0.4, pointRadius: 0 }] },
    options: { responsive: true, maintainAspectRatio: true, aspectRatio: 7, plugins: { tooltip: { enabled: false } }, scales: { x: { display: false }, y: { display: false } }, animation: { duration: 500 } },
  });
}

function renderRevenue(d) {
  const t = theme();
  const ctx = $('#revenueChart').getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 300);
  g.addColorStop(0, t.fill); g.addColorStop(1, 'transparent');
  charts.rev = new Chart($('#revenueChart'), {
    type: 'line',
    data: {
      labels: d.labels,
      datasets: [
        { label: 'MRR net', data: d.mrrNet, borderColor: t.brand, backgroundColor: g, borderWidth: 2, fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 4, pointHoverBackgroundColor: t.brand, pointHoverBorderColor: t.surface, pointHoverBorderWidth: 2 },
        { label: 'Période précédente', data: d.mrrPrev, borderColor: t.ink3, borderWidth: 1.5, borderDash: [4, 4], fill: false, tension: 0.4, pointRadius: 0 },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { tooltip: { ...tooltip(t), callbacks: { label: (i) => '  ' + i.dataset.label + ' : ' + eur(i.parsed.y) } } },
      scales: { ...baseScales(t), y: { ...baseScales(t).y, ticks: { color: t.ink3, font: { size: 11 }, maxTicksLimit: 5, callback: (v) => '€' + (v / 1000).toFixed(0) + 'k' } } },
      animation: { duration: 650 },
    },
  });
  $('#rev-legend').innerHTML =
    `<span><i style="height:3px;border-radius:2px;background:${t.brand}"></i>MRR net</span>` +
    `<span><i class="dash"></i>Période précédente</span>`;
}

function renderChannel() {
  const t = theme();
  charts.ch = new Chart($('#channelChart'), {
    type: 'bar',
    data: { labels: CHANNELS.labels, datasets: [{ data: CHANNELS.values, backgroundColor: t.ramp, hoverBackgroundColor: t.ramp, borderRadius: 6, maxBarThickness: 42 }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { tooltip: { ...tooltip(t), callbacks: { label: (i) => '  ' + fmt(i.parsed.y) + ' comptes' } } },
      scales: baseScales(t, { xTicks: 6 }), animation: { duration: 650 },
    },
  });
}

function renderPlan() {
  const t = theme();
  const total = PLANS.values.reduce((a, b) => a + b, 0);
  charts.plan = new Chart($('#planChart'), {
    type: 'doughnut',
    data: { labels: PLANS.labels, datasets: [{ data: PLANS.values, backgroundColor: t.ramp, borderColor: t.surface, borderWidth: 3, hoverOffset: 6 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '70%', plugins: { tooltip: { ...tooltip(t), callbacks: { label: (i) => '  ' + fmt(i.parsed) + ' (' + Math.round(i.parsed / total * 100) + '%)' } } }, animation: { duration: 650 } },
  });
  $('#donut-center').innerHTML = fmt(total) + '<small>comptes actifs</small>';
  $('#plan-legend').innerHTML = PLANS.labels.map((l, i) =>
    `<li><i style="background:${t.ramp[i]}"></i><span class="dl-name">${l}</span><span class="dl-val">${fmt(PLANS.values[i])}</span><span class="dl-pct">${Math.round(PLANS.values[i] / total * 100)}%</span></li>`
  ).join('');
}

/* ---------- non-chart render ---------- */
function renderKPIs(r) {
  const k = KPI[r];
  const set = (key, val, delta, unit = '') => {
    $(`[data-kpi="${key}"]`).textContent = val;
    const el = $(`[data-delta="${key}"]`);
    el.textContent = (delta > 0 ? '+' : '') + delta + unit;
    el.className = 'delta ' + (delta >= 0 ? 'pos' : 'neg');
  };
  // churn: a drop is good, so flip the visual class
  set('mrr', eur(k.mrr[0]), k.mrr[1], '%');
  set('users', fmt(k.users[0]), k.users[1], '%');
  set('conv', k.conv[0].toFixed(1) + '%', k.conv[1], ' pt');
  $('[data-kpi="churn"]').textContent = k.churn[0].toFixed(1) + '%';
  const ce = $('[data-delta="churn"]');
  ce.textContent = k.churn[1] + ' pt';
  ce.className = 'delta pos'; // churn going down = positive
}

const badgeLabel = { active: 'Actif', trial: 'Essai', churned: 'Résilié' };
let sortState = { key: 'date', dir: -1 };
function renderTable() {
  const rows = [...ROWS].sort((a, b) => {
    let x = a[sortState.key], y = b[sortState.key];
    if (typeof x === 'string') { x = x.toLowerCase(); y = y.toLowerCase(); }
    return (x < y ? -1 : x > y ? 1 : 0) * sortState.dir;
  });
  $('#signups tbody').innerHTML = rows.map((r) => {
    const initials = r.name.split(' ').map((w) => w[0]).join('').slice(0, 2);
    const d = new Date(r.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    return `<tr>
      <td><div class="cust"><span class="avatar">${initials}</span><div><div>${r.name}</div><small>${r.org}</small></div></div></td>
      <td><span class="plan-tag">${r.plan}</span></td>
      <td class="num">${eur(r.mrr)}</td>
      <td>${d}</td>
      <td><span class="badge ${r.status}">${badgeLabel[r.status]}</span></td>
    </tr>`;
  }).join('');
  $$('#signups th').forEach((th) => th.removeAttribute('aria-sort'));
  const th = $(`#signups th[data-sort="${sortState.key}"]`);
  if (th) th.setAttribute('aria-sort', sortState.dir === 1 ? 'ascending' : 'descending');
}

function renderFeed() {
  $('#feed').innerHTML = FEED.map((f) =>
    `<li><span class="feed-dot"></span><div class="feed-body"><strong>${f.s}</strong> <span style="color:var(--ink-3)">${f.p}</span></div><span class="feed-time">${f.t}</span></li>`
  ).join('');
}

/* ---------- orchestration ---------- */
let range = '30';
function renderCharts() {
  destroy();
  const d = build(range);
  $$('.spark').forEach((el) => spark(el, d.sparks[el.dataset.spark]));
  renderRevenue(d);
  renderChannel();
  renderPlan();
  renderFeed();
}
function renderAll() { renderKPIs(range); renderTable(); renderCharts(); }

/* ---------- events ---------- */
$$('.segmented button').forEach((b) => b.addEventListener('click', () => {
  $$('.segmented button').forEach((x) => { x.classList.remove('on'); x.removeAttribute('aria-selected'); });
  b.classList.add('on'); b.setAttribute('aria-selected', 'true');
  range = b.dataset.range; renderKPIs(range); renderCharts();
}));

$('#theme-btn').addEventListener('click', () => {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('pulse-theme', next);
  renderCharts(); renderFeed();
});

$$('#signups th[data-sort]').forEach((th) => th.addEventListener('click', () => {
  const key = th.dataset.sort;
  sortState = { key, dir: sortState.key === key ? -sortState.dir : (key === 'mrr' ? -1 : 1) };
  renderTable();
}));

// mobile drawer
const app = $('.app'), scrim = $('#scrim');
const openNav = () => { app.classList.add('nav-open'); scrim.hidden = false; };
const closeNav = () => { app.classList.remove('nav-open'); scrim.hidden = true; };
$('#menu-btn').addEventListener('click', openNav);
$('#sidebar-close').addEventListener('click', closeNav);
scrim.addEventListener('click', closeNav);
$$('.nav-item').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  $$('.nav-item').forEach((x) => x.classList.remove('active'));
  a.classList.add('active'); closeNav();
}));

renderAll();
