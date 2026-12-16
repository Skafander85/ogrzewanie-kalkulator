// Weryfikacja wektorów testowych z BRIEF-agenta.md sekcja 8.
// Uruchomienie: node tests/verify.mjs
import { computeHeat, DEFAULTS, electricityPrice, normalizeSettings } from '../public/calc.js';

let failed = 0;

function check(label, actual, expected, tol = 0.1) {
  const ok = Math.abs(actual - expected) <= tol;
  if (!ok) failed++;
  console.log(`${ok ? 'OK ' : 'FAIL'} ${label}: ${actual.toFixed(4)} (oczek. ${expected}, tol ${tol})`);
}

function rowsById(res) {
  return Object.fromEntries(res.rows.map((r) => [r.id, r]));
}

// ---- Test A — Dogrzanie ----
console.log('\n== Test A — Dogrzanie (A=100, 10->20 C, srednia) ==');
const a = computeHeat(
  { mode: 'dogrzanie', area: 100, tStart: 10, tTarget: 20, mass: 'srednia' },
  DEFAULTS,
);
check('E_cieplo [kWh]', a.eCieplo, 120, 0.01);
const ra = rowsById(a);
check('pompaCiepla koszt', ra.pompaCiepla.koszt, 30.0);
check('klimatyzacja koszt', ra.klimatyzacja.koszt, 34.29);
check('gaz koszt', ra.gaz.koszt, 36.61);
check('pellet koszt', ra.pellet.koszt, 39.77);
check('kominek koszt', ra.kominek.koszt, 47.06);
check('gaz zuzycie [m3]', ra.gaz.zuzycie, 11.7, 0.01);
check('pellet zuzycie [kg]', ra.pellet.zuzycie, 28.41, 0.01);
check('kominek zuzycie [m3 mp]', ra.kominek.zuzycie, 0.094, 0.001);
check('gaz E_paliwo [kWh]', ra.gaz.ePal, 126.3, 0.1);
check('kociolDrewno koszt', ra.kociolDrewno.koszt, 39.22);
check('kociolDrewno E_paliwo [kWh]', ra.kociolDrewno.ePal, 133.3, 0.1);
check('kociolDrewno zuzycie [m3 mp]', ra.kociolDrewno.zuzycie, 0.078, 0.001);
check('piecElektrodowy koszt', ra.piecElektrodowy.koszt, 121.21);
check('piecElektrodowy E_paliwo [kWh]', ra.piecElektrodowy.ePal, 121.2, 0.1);
check('piecElektrodowy zuzycie [kWh]', ra.piecElektrodowy.zuzycie, 121.2, 0.1);
check('Test A: 7 wierszy', a.rows.length, 7, 0);

// ---- Test B — Sezon ----
console.log('\n== Test B — Sezon (A=120, dobrze ocieplony=70) ==');
const b = computeHeat(
  { mode: 'sezon', area: 120, standard: 'dobry' },
  DEFAULTS,
);
check('E_cieplo [kWh/rok]', b.eCieplo, 8400, 0.01);
const rb = rowsById(b);
check('pompaCiepla koszt', rb.pompaCiepla.koszt, 2210.53);
check('gaz koszt', rb.gaz.koszt, 2562.56);
check('klimatyzacja koszt', rb.klimatyzacja.koszt, 2625.0);
check('pellet koszt', rb.pellet.koszt, 2784.09);
check('kominek koszt', rb.kominek.koszt, 3294.12);
check('gaz zuzycie [m3]', rb.gaz.zuzycie, 818.71, 0.01);
check('pellet zuzycie [kg]', rb.pellet.zuzycie, 1988.64, 0.01);
check('kominek zuzycie [m3 mp]', rb.kominek.zuzycie, 6.59, 0.01);
check('kociolDrewno koszt', rb.kociolDrewno.koszt, 2745.1);
check('kociolDrewno E_paliwo [kWh]', rb.kociolDrewno.ePal, 9333.3, 0.1);
check('kociolDrewno zuzycie [m3 mp]', rb.kociolDrewno.zuzycie, 5.49, 0.01);
check('piecElektrodowy koszt', rb.piecElektrodowy.koszt, 8484.85);
check('piecElektrodowy E_paliwo [kWh]', rb.piecElektrodowy.ePal, 8484.8, 0.1);
check('piecElektrodowy zuzycie [kWh]', rb.piecElektrodowy.zuzycie, 8484.8, 0.1);
check('Test B: 7 wierszy', b.rows.length, 7, 0);

// ---- Kolejnosc rankingu (rosnaco po koszcie) ----
console.log('\n== Ranking ==');
const orderA = a.rows.map((r) => r.id).join(' < ');
const orderB = b.rows.map((r) => r.id).join(' < ');
console.log(`A: ${orderA}`);
console.log(`B: ${orderB}`);
check('A najtanszy = pompaCiepla', a.rows[0].id === 'pompaCiepla' ? 0 : 1, 0, 0);
check('B najtanszy = pompaCiepla', b.rows[0].id === 'pompaCiepla' ? 0 : 1, 0, 0);
check(
  'A pelny ranking (7)',
  orderA === 'pompaCiepla < klimatyzacja < gaz < kociolDrewno < pellet < kominek < piecElektrodowy' ? 0 : 1,
  0,
  0,
);
check(
  'B pelny ranking (7)',
  orderB === 'pompaCiepla < gaz < klimatyzacja < kociolDrewno < pellet < kominek < piecElektrodowy' ? 0 : 1,
  0,
  0,
);

// stale nowych zrodel (sekcja 5 bryfu)
check('eta dogrzanie kociolDrewno', DEFAULTS.eff.dogrzanie.kociolDrewno, 0.9, 0);
check('eta dogrzanie piecElektrodowy', DEFAULTS.eff.dogrzanie.piecElektrodowy, 0.99, 0);
check('eta sezon kociolDrewno', DEFAULTS.eff.sezon.kociolDrewno, 0.9, 0);
check('eta sezon piecElektrodowy', DEFAULTS.eff.sezon.piecElektrodowy, 0.99, 0);

// ---- Testy brzegowe ----
console.log('\n== Brzegowe ==');
const z = computeHeat(
  { mode: 'dogrzanie', area: 100, tStart: 20, tTarget: 20, mass: 'srednia' },
  DEFAULTS,
);
check('deltaT=0 -> E_cieplo 0', z.eCieplo, 0, 0);
const zOk = z.rows.every((r) => r.koszt === 0 && Number.isFinite(r.koszt));
check('deltaT=0 -> wszystkie koszty 0 i bez NaN', zOk ? 0 : 1, 0, 0);

const area0 = computeHeat({ mode: 'dogrzanie', area: 0, tStart: 10, tTarget: 20, mass: 'srednia' }, DEFAULTS);
check('area=0 -> error', area0.error ? 0 : 1, 0, 0);
console.log('  error:', area0.error);

const empty = computeHeat({ mode: 'sezon', area: null, standard: 'dobry' }, DEFAULTS);
check('area=puste -> error', empty.error ? 0 : 1, 0, 0);

// zmiana ceny -> przeliczenie
const cheaperGas = JSON.parse(JSON.stringify(DEFAULTS));
cheaperGas.prices.gaz = 1.0;
const b2 = computeHeat({ mode: 'sezon', area: 120, standard: 'dobry' }, cheaperGas);
const rb2 = rowsById(b2);
check('gaz po obnizce ceny (3.13->1.00) koszt', rb2.gaz.koszt, 818.71, 0.02);

// ---- Test C — Sezon, taryfa G12w ----
console.log('\n== Test C — Sezon, G12w (0.70×0.55 + 0.30×1.00 = 0.685) ==');
const g12w = JSON.parse(JSON.stringify(DEFAULTS));
g12w.tariff = { type: 'G12w', day: 1.0, night: 0.55, nightShare: 0.7 };
check('cena_el G12w [zł/kWh]', electricityPrice(g12w), 0.685, 1e-9);
const c = computeHeat({ mode: 'sezon', area: 120, standard: 'dobry' }, g12w);
const rc = rowsById(c);
check('pompaCiepla koszt', rc.pompaCiepla.koszt, 1514.21);
check('klimatyzacja koszt', rc.klimatyzacja.koszt, 1798.13);
check('piecElektrodowy koszt', rc.piecElektrodowy.koszt, 5812.12);
check('gaz koszt (bez zmian)', rc.gaz.koszt, 2562.56);
check('kociolDrewno koszt (bez zmian)', rc.kociolDrewno.koszt, 2745.1);
check('pellet koszt (bez zmian)', rc.pellet.koszt, 2784.09);
check('kominek koszt (bez zmian)', rc.kominek.koszt, 3294.12);
check(
  'G12w ranking',
  c.rows.map((r) => r.id).join(' < ') ===
    'pompaCiepla < klimatyzacja < gaz < kociolDrewno < pellet < kominek < piecElektrodowy'
    ? 0
    : 1,
  0,
  0,
);

// ---- Brzegowe: taryfa G11 <-> G12w, kolor kosztu zakupu ----
console.log('\n== Brzegowe: taryfa + kolor ==');
// G11 (Test B) vs G12w (Test C): tylko 3 elektryczne się zmieniają
for (const id of ['gaz', 'kociolDrewno', 'pellet', 'kominek']) {
  check(`G11 vs G12w: ${id} bez zmian`, rb[id].koszt, rc[id].koszt, 1e-9);
}
check('G11 vs G12w: pompaCiepla zmieniona', Math.abs(rb.pompaCiepla.koszt - rc.pompaCiepla.koszt) > 1 ? 0 : 1, 0, 0);
check('G11 vs G12w: klimatyzacja zmieniona', Math.abs(rb.klimatyzacja.koszt - rc.klimatyzacja.koszt) > 1 ? 0 : 1, 0, 0);
check('G11 vs G12w: piecElektrodowy zmieniony', Math.abs(rb.piecElektrodowy.koszt - rc.piecElektrodowy.koszt) > 1 ? 0 : 1, 0, 0);

// kolor kosztu zakupu NIE zmienia sortowania (Test A: pompa = czerwony, piec elektrodowy = zielony)
check(
  'kolor nie zmienia sortowania: A[0]=pompaCiepla (red)',
  a.rows[0].id === 'pompaCiepla' && a.rows[0].purchaseColor === 'red' ? 0 : 1,
  0,
  0,
);
check(
  'kolor: A[6]=piecElektrodowy (green)',
  a.rows[6].id === 'piecElektrodowy' && a.rows[6].purchaseColor === 'green' ? 0 : 1,
  0,
  0,
);
check('kolory przypisane (7)', a.rows.every((r) => ['green', 'yellow', 'red'].includes(r.purchaseColor)) ? 0 : 1, 0, 0);
check('A posortowane po koszcie', a.rows.every((r, i) => i === 0 || a.rows[i - 1].koszt <= r.koszt) ? 0 : 1, 0, 0);

// stare zapisy bez taryfy -> G11; reset -> G11
const legacy = { prices: { prad: 1 }, eff: { dogrzanie: {}, sezon: {} } };
check('stary zapis bez taryfy -> G11', normalizeSettings(legacy).tariff.type === 'G11' ? 0 : 1, 0, 0);
check('reset -> G11', normalizeSettings(null).tariff.type === 'G11' ? 0 : 1, 0, 0);

console.log(`\n${failed === 0 ? 'ALL PASS' : failed + ' FAILED'}`);
process.exit(failed === 0 ? 0 : 1);
