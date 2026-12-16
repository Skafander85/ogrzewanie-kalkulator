# AGENTS.md — Kalkulator kosztów ogrzewania (ParsecLab)

Jednostronicowy, statyczny kalkulator porównujący 7 źródeł ogrzewania w Polsce.
Vanilla JS, bez frameworka, bez build stepu, bez Workera i bez D1.

## Mapa plików

| Plik | Co to jest |
| --- | --- |
| `public/index.html` | Jedna strona: dane wejściowe, panel Ustawienia, wyniki, wykres, callout. Ładuje `/app.js` jako module. |
| `public/calc.js` | **Czysty silnik** (bez DOM): `DEFAULTS`, `SOURCES`, `MASS`, `STANDARDS`, `normalizeSettings()`, `computeHeat()`. Testowany w Node. |
| `public/app.js` | UI: odczyt formularza, `localStorage` (`ogrzewanie:ustawienia`), render tabeli/wykresu/callouta, walidacja. |
| `public/styles.css` | Style (dark, systemowy font, bez CDN). |
| `tests/verify.mjs` | Wektory testowe z briefu (Test A, Test B, brzegowe). `npm test`. |
| `wrangler.jsonc` | Statyczne assety (`./public`), bez `main` i bez D1. |

## Stałe i wzory (jedno źródło prawdy: `public/calc.js`)

- **Dogrzanie:** `E_cieplo = A × max(0, T_doc − T_pocz) × c_bud`; `c_bud`: lekka 0.08, średnia 0.12, ciężka 0.18.
- **Sezon:** `E_cieplo = A × wskaźnik`; stary 180, średni 110, dobry 70, pasywny 40 kWh/m²/rok.
- **Wspólne:** `E_paliwo = E_cieplo / η`; `zużycie = E_paliwo / energia_jedn`; `koszt = zużycie × cena_jedn`.
- **Domyślne ceny PL 2025:** prąd 1.00 zł/kWh (COP 3.5/3.2 i 4.0/3.8; piec elektrodowy η 0.99/0.99, bez COP),
  gaz 3.13 zł/m³ @10.8 kWh/m³ (η 0.95), pellet 1.40 zł/kg @4.8 kWh/kg (η 0.88),
  drewno 500 zł/m³(mp) @1700 kWh/m³(mp) (kocioł na drewno zgazowujący η 0.90, kominek η 0.75).
- Energia jednostkowa paliwa to **stała fizyczna** (nieedytowalna w UI, wg briefu „trzymać te wartości”).
  Edytowalne: ceny paliw + sprawności/COP (dwa zestawy: dogrzanie i sezon).

## Komendy

```bash
npm run dev     # wrangler dev (http://127.0.0.1:8787)
npm test        # node tests/verify.mjs — wektory Test A/B + brzegowe (tolerancja 0.1 zł)
npm run deploy  # wrangler deploy (static assets)
```

## Konwencje / pułapki

- Zmiana stałych/wzorów **tylko** po uzgodnieniu z briefem (`BRIEF-agenta.md`).
- `calc.js` musi pozostać bez DOM (importowany przez Node w testach).
- Liczby: `Intl.NumberFormat('pl-PL')`; koszt 2 miejsca, kWh max 1, m³ 2, kg 2, m³(mp) 2–3.
- Wyniki sortowane rosnąco po `koszt`; najtańszy wiersz ma klasę `best` + badge.
- `[hidden] { display: none !important }` w `styles.css` — bo `.fields-grid { display: grid }` inaczej by je nadpisało.
