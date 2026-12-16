// Silnik obliczeniowy — kalkulator porównania kosztów ogrzewania.
// Czysty moduł ES: bez DOM, bez zależności. Importowany przez app.js (przeglądarka)
// i przez tests/verify.mjs (Node).
//
// Wzory wg BRIEF-agenta.md sekcja 4:
//   Dogrzanie:  E_cieplo = A * max(0, T_doc - T_pocz) * c_bud      [kWh]
//   Sezon:      E_cieplo = A * wskaznik_roczny                       [kWh/rok]
//   E_paliwo    = E_cieplo / eta
//   zuzycie     = E_paliwo / energia_jedn_paliwa
//   koszt       = zuzycie * cena_jedn

// Domyślne stałe i ceny — średnie PL 2025 (brutto). Edytowalne w UI (localStorage).
export const DEFAULTS = {
  prices: {
    prad: 1.0,     // zł/kWh
    gaz: 3.13,     // zł/m³
    pellet: 1.4,   // zł/kg
    drewno: 500,   // zł/m³ (mp)
  },
  eff: {
    dogrzanie: {
      klimatyzacja: 3.5,
      pompaCiepla: 4.0,
      gaz: 0.95,
      pellet: 0.88,
      kociolDrewno: 0.9,
      kominek: 0.75,
      piecElektrodowy: 0.99,
    },
    sezon: {
      klimatyzacja: 3.2,
      pompaCiepla: 3.8,
      gaz: 0.95,
      pellet: 0.88,
      kociolDrewno: 0.9,
      kominek: 0.75,
      piecElektrodowy: 0.99,
    },
  },
};

// masa budynku -> c_bud [kWh/(m²·K)]
export const MASS = {
  lekka: 0.08,
  srednia: 0.12,
  ciezka: 0.18,
};

export const MASS_LABELS = {
  lekka: 'Lekka (szkielet, GK)',
  srednia: 'Średnia (pustak, ocieplony)',
  ciezka: 'Ciężka (cegła pełna / beton)',
};

// standard budynku -> wskaźnik [kWh/m²/rok]
export const STANDARDS = {
  stary: 180,
  sredni: 110,
  dobry: 70,
  pasywny: 40,
};

export const STANDARD_LABELS = {
  stary: 'Stary, nieocieplony (przed ~1990)',
  sredni: 'Średnio ocieplony (1990–2010)',
  dobry: 'Dobrze ocieplony / nowy (po 2015)',
  pasywny: 'Energooszczędny / pasywny',
};

// 7 źródeł. energyPerUnit = energia jednostkowa paliwa (stała fizyczna, wg sekcji 5).
export const SOURCES = [
  {
    id: 'klimatyzacja',
    name: 'Klimatyzacja (powietrze-powietrze)',
    fuelId: 'prad',
    fuelLabel: 'prąd',
    unit: 'kWh',
    energyPerUnit: 1,
  },
  {
    id: 'pompaCiepla',
    name: 'Pompa ciepła (powietrze-woda)',
    fuelId: 'prad',
    fuelLabel: 'prąd',
    unit: 'kWh',
    energyPerUnit: 1,
  },
  {
    id: 'gaz',
    name: 'Kocioł gazowy kondensacyjny',
    fuelId: 'gaz',
    fuelLabel: 'gaz ziemny',
    unit: 'm³',
    energyPerUnit: 10.8,
  },
  {
    id: 'pellet',
    name: 'Piec na pellet',
    fuelId: 'pellet',
    fuelLabel: 'pellet',
    unit: 'kg',
    energyPerUnit: 4.8,
  },
  {
    id: 'kociolDrewno',
    name: 'Kocioł na drewno (zgazowujący)',
    fuelId: 'drewno',
    fuelLabel: 'drewno liściaste',
    unit: 'm³ (mp)',
    energyPerUnit: 1700,
  },
  {
    id: 'kominek',
    name: 'Kominek (wkład zamknięty)',
    fuelId: 'drewno',
    fuelLabel: 'drewno liściaste',
    unit: 'm³ (mp)',
    energyPerUnit: 1700,
  },
  {
    id: 'piecElektrodowy',
    name: 'Piec elektrodowy',
    fuelId: 'prad',
    fuelLabel: 'prąd',
    unit: 'kWh',
    energyPerUnit: 1,
  },
];

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);

// Łączy zapisane ustawienia z domyślnymi (ignoruje śmieci z localStorage).
export function normalizeSettings(saved) {
  const out = {
    prices: { ...DEFAULTS.prices },
    eff: {
      dogrzanie: { ...DEFAULTS.eff.dogrzanie },
      sezon: { ...DEFAULTS.eff.sezon },
    },
  };
  if (!saved || typeof saved !== 'object') return out;
  if (saved.prices && typeof saved.prices === 'object') {
    for (const k of Object.keys(out.prices)) {
      if (Number.isFinite(num(saved.prices[k])) && saved.prices[k] > 0) out.prices[k] = saved.prices[k];
    }
  }
  if (saved.eff && typeof saved.eff === 'object') {
    for (const mode of ['dogrzanie', 'sezon']) {
      if (saved.eff[mode] && typeof saved.eff[mode] === 'object') {
        for (const k of Object.keys(out.eff[mode])) {
          if (Number.isFinite(num(saved.eff[mode][k])) && saved.eff[mode][k] > 0) out.eff[mode][k] = saved.eff[mode][k];
        }
      }
    }
  }
  return out;
}

// Zwraca { eCieplo, rows } albo { error }.
// input: { mode: 'dogrzanie'|'sezon', area, tStart?, tTarget?, mass?, standard? }
export function computeHeat(input, settings) {
  const s = normalizeSettings(settings);
  const area = Number(input && input.area);
  if (!Number.isFinite(area) || area <= 0) {
    return { error: 'Podaj metraż większy od 0.' };
  }

  const mode = input.mode === 'sezon' ? 'sezon' : 'dogrzanie';
  let eCieplo;

  if (mode === 'dogrzanie') {
    const tStart = Number(input.tStart) || 0;
    const tTarget = Number(input.tTarget) || 0;
    const dt = Math.max(0, tTarget - tStart); // guard: nie ujemne
    const cBud = MASS[input.mass] ?? MASS.srednia;
    eCieplo = area * dt * cBud;
  } else {
    const wskaznik = STANDARDS[input.standard] ?? STANDARDS.dobry;
    eCieplo = area * wskaznik;
  }

  const effSet = s.eff[mode];

  const rows = SOURCES.map((src) => {
    const etaRaw = Number(effSet[src.id]);
    const eta = Number.isFinite(etaRaw) && etaRaw > 0 ? etaRaw : 0;
    const ePal = eta > 0 ? eCieplo / eta : 0;
    const zuzycie = ePal / src.energyPerUnit;
    const price = s.prices[src.fuelId];
    const koszt = zuzycie * price;
    return {
      id: src.id,
      name: src.name,
      fuelLabel: src.fuelLabel,
      unit: src.unit,
      eta,
      ePal,
      zuzycie,
      price,
      koszt,
    };
  });

  rows.sort((a, b) => a.koszt - b.koszt);

  return { eCieplo, rows };
}
