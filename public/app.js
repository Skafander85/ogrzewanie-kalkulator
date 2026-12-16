// UI kalkulatora kosztów ogrzewania — waniliowy JS, bez frameworka.
// Silnik liczący jest w calc.js (czysty moduł ES, testowany w Node).
import {
  SOURCES,
  normalizeSettings,
  electricityPrice,
  computeHeat,
} from './calc.js';

const LS_KEY = 'ogrzewanie:ustawienia';

function loadSettings() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return normalizeSettings(raw ? JSON.parse(raw) : null);
  } catch {
    return normalizeSettings(null);
  }
}

function saveSettings() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(settings));
  } catch {
    /* prywatny tryb / brak miejsca — ignorujemy */
  }
}

let settings = loadSettings();

// ---- formatowanie pl-PL ----
// useGrouping: true -> wymusza separator tysięcy także dla liczb 4-cyfrowych
// (CLDR pl ma minimumGroupingDigits=2, więc bez tego 8400 renderuje się jako "8400").
const nfKwh = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 1, useGrouping: true });
const nf2 = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: true });
const nf3 = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 3, useGrouping: true });
const nfEta = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 2, useGrouping: true });

const fmtKwh = (v) => nfKwh.format(v);
const fmtCost = (v) => nf2.format(v);
const fmtEta = (v) => nfEta.format(v);

function fmtZuzycie(v, unit) {
  if (unit === 'kWh') return nfKwh.format(v);
  if (unit === 'm³ (mp)') return v < 1 ? nf3.format(v) : nf2.format(v);
  return nf2.format(v);
}

// ---- panel Ustawienia ----
const PRICE_META = [
  { id: 'prad', label: 'Prąd', unit: 'zł/kWh' },
  { id: 'gaz', label: 'Gaz ziemny', unit: 'zł/m³' },
  { id: 'pellet', label: 'Pellet', unit: 'zł/kg' },
  { id: 'drewno', label: 'Drewno liściaste', unit: 'zł/m³ (mp)' },
];

const pricesTable = document.getElementById('settings-prices');
const effTable = document.getElementById('settings-eff');

function buildSettingsUI() {
  let pHtml = '<thead><tr><th>Paliwo</th><th>Cena</th></tr></thead><tbody>';
  for (const p of PRICE_META) {
    pHtml += `<tr data-price-row="${p.id}"><td>${p.label}</td><td>` +
      `<input type="number" data-price="${p.id}" value="${settings.prices[p.id]}" min="0" step="0.01">` +
      `<span class="unit">${p.unit}</span></td></tr>`;
  }
  pHtml += '</tbody>';
  pricesTable.innerHTML = pHtml;

  let eHtml = '<thead><tr><th>Źródło</th><th>Dogrzanie (COP/η)</th><th>Sezon (SCOP/η)</th></tr></thead><tbody>';
  for (const s of SOURCES) {
    eHtml += `<tr><td>${s.name}</td>` +
      `<td><input type="number" data-eff-mode="dogrzanie" data-eff-id="${s.id}" value="${settings.eff.dogrzanie[s.id]}" min="0" step="0.01"></td>` +
      `<td><input type="number" data-eff-mode="sezon" data-eff-id="${s.id}" value="${settings.eff.sezon[s.id]}" min="0" step="0.01"></td></tr>`;
  }
  eHtml += '</tbody>';
  effTable.innerHTML = eHtml;
}

// ---- taryfa prądu (G11 / G12w) ----
const elTariffType = document.getElementById('tariff-type');
const elTariffG12w = document.getElementById('tariff-g12w');
const elTariffDay = document.getElementById('tariff-day');
const elTariffNight = document.getElementById('tariff-night');
const elTariffShare = document.getElementById('tariff-night-share');
const elTariffEffective = document.getElementById('tariff-effective');
const nfPrice = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 3, useGrouping: true });

function syncTariffUI() {
  const t = settings.tariff;
  const focus = document.activeElement;

  elTariffType.value = t.type;
  if (focus !== elTariffDay) elTariffDay.value = t.day;
  if (focus !== elTariffNight) elTariffNight.value = t.night;
  if (focus !== elTariffShare) elTariffShare.value = Math.round(t.nightShare * 100);
  elTariffG12w.hidden = t.type !== 'G12w';

  // W G12w cena prądu wynika z pól dzień/noc — wiersz „Prąd" w tabeli cen jest wtedy ukryty.
  const pradRow = pricesTable.querySelector('tr[data-price-row="prad"]');
  if (pradRow) pradRow.hidden = t.type === 'G12w';

  const eff = electricityPrice(settings);
  if (t.type === 'G12w') {
    const sharePct = Math.round(t.nightShare * 100);
    elTariffEffective.textContent =
      `Efektywna cena prądu: ${nfPrice.format(eff)} zł/kWh ` +
      `(${sharePct}% nocy × ${nfPrice.format(t.night)} + ${100 - sharePct}% dnia × ${nfPrice.format(t.day)})`;
  } else {
    elTariffEffective.textContent = `Cena prądu (G11): ${nf2.format(settings.prices.prad)} zł/kWh`;
  }
}

const settingsDetails = document.getElementById('settings-details');

function onSettingsChange(e) {
  const el = e.target;
  if (el.dataset.price) {
    const v = Number(el.value);
    if (Number.isFinite(v) && v > 0) settings.prices[el.dataset.price] = v;
  } else if (el.dataset.effMode) {
    const v = Number(el.value);
    if (Number.isFinite(v) && v > 0) settings.eff[el.dataset.effMode][el.dataset.effId] = v;
  } else if (el.id === 'tariff-type') {
    settings.tariff.type = el.value === 'G12w' ? 'G12w' : 'G11';
  } else if (el.id === 'tariff-day') {
    const v = Number(el.value);
    if (Number.isFinite(v) && v > 0) settings.tariff.day = v;
  } else if (el.id === 'tariff-night') {
    const v = Number(el.value);
    if (Number.isFinite(v) && v >= 0) settings.tariff.night = v;
  } else if (el.id === 'tariff-night-share') {
    const v = Number(el.value);
    if (Number.isFinite(v)) settings.tariff.nightShare = Math.min(1, Math.max(0, v / 100));
  } else {
    return;
  }
  saveSettings();
  syncTariffUI();
  render();
}

settingsDetails.addEventListener('input', onSettingsChange);
settingsDetails.addEventListener('change', onSettingsChange);

document.getElementById('reset-settings').addEventListener('click', () => {
  settings = normalizeSettings(null);
  saveSettings();
  buildSettingsUI();
  syncTariffUI();
  render();
});

// ---- odczyt wejścia ----
function getState() {
  const mode = document.querySelector('input[name="mode"]:checked')?.value || 'dogrzanie';
  return {
    mode,
    area: document.getElementById('area').value,
    tStart: document.getElementById('t-start').value,
    tTarget: document.getElementById('t-target').value,
    mass: document.getElementById('mass').value,
    standard: document.getElementById('standard').value,
  };
}

// ---- render ----
const elError = document.getElementById('error');
const elHeat = document.getElementById('heat-demand');
const elBody = document.getElementById('results-body');
const elTbody = document.getElementById('results-tbody');
const elChart = document.getElementById('chart');
const elCallout = document.getElementById('callout');
const dogFields = document.getElementById('dogrzanie-fields');
const sezFields = document.getElementById('sezon-fields');

function render() {
  const state = getState();
  const isDog = state.mode === 'dogrzanie';
  dogFields.hidden = !isDog;
  sezFields.hidden = isDog;

  const res = computeHeat(state, settings);

  if (res.error) {
    elError.textContent = res.error;
    elError.hidden = false;
    elHeat.textContent = '';
    elBody.hidden = true;
    return;
  }

  elError.hidden = true;
  elBody.hidden = false;

  const unit = isDog ? 'kWh' : 'kWh/rok';
  elHeat.innerHTML = `Zapotrzebowanie na ciepło: <strong>${fmtKwh(res.eCieplo)} ${unit}</strong>`;

  const maxKoszt = Math.max(...res.rows.map((r) => r.koszt), 0);

  elTbody.innerHTML = res.rows.map((r, i) => {
    const best = i === 0;
    const badge = best ? '<span class="badge-best">najtaniej</span>' : '';
    const dot = `<span class="dot dot-${r.purchaseColor}" title="Koszt zakupu z montażem: ${r.purchaseRange}" aria-label="Koszt zakupu z montażem: ${r.purchaseRange}"></span>`;
    return `<tr class="${best ? 'best' : ''}">
      <td>${dot}${r.name}${badge}</td>
      <td class="num">${fmtEta(r.eta)}</td>
      <td class="num">${fmtKwh(r.ePal)} kWh</td>
      <td class="num">${fmtZuzycie(r.zuzycie, r.unit)} ${r.unit}</td>
      <td class="num">${fmtCost(r.koszt)} zł</td>
    </tr>`;
  }).join('');

  elChart.innerHTML = res.rows.map((r, i) => {
    const pct = maxKoszt > 0 ? (r.koszt / maxKoszt) * 100 : 0;
    return `<div class="chart-row${i === 0 ? ' best' : ''}">
      <span class="chart-label">${r.name}</span>
      <div class="chart-bar-wrap"><div class="chart-bar" style="width:${pct.toFixed(1)}%"></div></div>
      <span class="chart-value">${fmtCost(r.koszt)} zł</span>
    </div>`;
  }).join('');

  const best = res.rows[0];
  elCallout.innerHTML = `Najtańsze: <strong>${best.name}</strong> — ${fmtCost(best.koszt)} zł${isDog ? '' : '/rok'}`;
}

// ---- zdarzenia ----
document.querySelectorAll('input[name="mode"]').forEach((r) => r.addEventListener('change', render));
['area', 't-start', 't-target', 'mass', 'standard'].forEach((id) => {
  const el = document.getElementById(id);
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});

// ---- start ----
buildSettingsUI();
syncTariffUI();
render();
