# OgrzewanieKalkulator

Kalkulator porównujący koszty ogrzewania mieszkania w Polsce — 7 źródeł ciepła w jednym miejscu.

**Live:** https://ogrzewanie.remontkalkulator.online/

## Co robi

Dla podanych parametrów liczy dla każdego źródła: **energię końcową (kWh)**, **zużycie paliwa** w naturalnej jednostce (m³ gazu, kg pelletu, m³ drewna, kWh prądu), **koszt w zł** i **ranking** od najtańszego. Wyniki sortuje po koszcie eksploatacji, pokazuje prosty wykres słupkowy i callout z najtańszym źródłem.

**Źródła (7):** klimatyzacja (powietrze-powietrze), pompa ciepła (powietrze-woda), kocioł gazowy kondensacyjny, piec na pellet, kocioł na drewno (zgazowujący), kominek (wkład zamknięty), piec elektrodowy.

**Tryby:**
- **Dogrzanie** — metraż, temperatura początkowa → docelowa, masa budynku.
- **Sezon grzewczy** — metraż, standard/ocieplenie budynku (kWh/m²/rok).

**Ustawienia (localStorage + „Przywróć domyślne"):**
- ceny paliw (prąd, gaz, pellet, drewno) i sprawności/COP (dwa zestawy: dogrzanie, sezon),
- **taryfa prądu G11 / G12w** — w G12w cena efektywna = udział nocy × cena noc + (1 − udział) × cena dzień (domyślnie 0,70×0,55 + 0,30×1,00 = 0,685 zł/kWh); działa tylko na klimatyzację, pompę ciepła i piec elektrodowy,
- kolorowa kropka przy każdym wierszu = orientacyjny **koszt zakupu z montażem** (zielony/żółty/czerwony + tooltip i legenda) — tylko informacja, nie wpływa na ranking.

Domyślne ceny to średnie ceny w Polsce 2025 (brutto). Wartości orientacyjne — kalkulator nie stanowi audytu energetycznego.

## Stack

Statyczna strona bez frameworka i bez build stepu: **vanilla JS**, HTML, CSS. Hosting: **Cloudflare Workers (static assets)**. Bez Workera, bez D1, bez płatności.

## Struktura

| Plik | Opis |
| --- | --- |
| `public/index.html` | Jedna strona: dane wejściowe, Ustawienia, wyniki, wykres, callout. |
| `public/calc.js` | Czysty silnik (bez DOM): stałe, `normalizeSettings()`, `electricityPrice()`, `computeHeat()`. |
| `public/app.js` | UI: render tabeli/wykresu, localStorage, walidacja, taryfa. |
| `public/styles.css` | Style (dark, system font, bez CDN). |
| `tests/verify.mjs` | Wektory testowe (Test A/B/C + brzegowe), `npm test`. |
| `AGENTS.md` | Krótka mapa repo i stałe dla agentów. |
| `BRIEF-agenta.md` | Pełna specyfikacja produktu (źródło prawdy). |

## Uruchomienie

```bash
npm run dev     # wrangler dev → http://127.0.0.1:8787
npm test        # node tests/verify.mjs (wektory A/B/C + brzegowe, tolerancja ±0.1 zł)
npm run deploy  # wrangler deploy (static assets)
```

## Uwagi

- Kalkulator porównuje **koszt eksploatacji** — nie uwzględnia kosztu zakupu/montażu (kolorowa kropka to tylko informacja; pełny zwrot inwestycji planowany w v2).
- Formatowanie liczb: `Intl.NumberFormat('pl-PL')` (przecinek dziesiętny, spacja jako separator tysięcy).
