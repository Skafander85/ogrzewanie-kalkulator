# Bryf agenta — Kalkulator porównania kosztów ogrzewania

> Dla: `@senior-full-stack-developer` (lub dowolny agent kodujący).
> Język strony: **polski**. Produkt ParsecLab, spójny z `remontkalkulator.online`.

---

## 1. Cel produktu

Jednostronicowy kalkulator, który dla zadanych parametrów (metraż + temperatura / standard budynku)
porównuje **7 źródeł ogrzewania** i pokazuje dla każdego:

1. ile energii **końcowej** (paliwa) potrzebuje (kWh),
2. zużycie paliwa w naturalnej jednostce (m³ gazu, kg pelletu, m³ drewna, kWh prądu),
3. koszt w zł,
4. ranking od najtańszego,
5. kolorowy wskaźnik **kosztu zakupu** (zielony = tani, czerwony = drogi) — informacyjnie.

Źródła: **klimatyzacja (pompa ciepła powietrze-powietrze), pompa ciepła (powietrze-woda), kocioł gazowy kondensacyjny, piec na pellet, kocioł na drewno (zgazowujący), kominek (wkład zamknięty), piec elektrodowy.**

### Przewaga (dlaczego ktoś wejdzie i zostanie)
Jedno miejsce, które **liczy i porównuje** wszystkie popularne źródła naraz i podaje wynik
w konkretnej jednostce paliwa („ile kubików drewna", „ile kg pelletu"), a nie tylko abstrakcyjne kWh.
Konkurencja zwykle pokazuje tylko roczny koszt albo tylko jedno źródło.

---

## 2. Zakres MVP (co budujemy)

1. **Tryb „Dogrzanie"** — input: metraż, temperatura początkowa i docelowa, masa budynku.
   Wynik: energia + zużycie paliwa + koszt dla każdego źródła.
2. **Tryb „Sezon grzewczy"** — input: metraż + standard/ocieplenie budynku.
   Wynik: roczne zużycie + roczny koszt + ranking. *(To jest właściwe porównanie „co się opłaca".)*
3. **Tabela porównawcza** — kolumny: źródło, sprawność/COP, energia końcowa, zużycie, koszt.
   Wiersze **posortowane po koszcie rosnąco**, najtańszy wyróżniony.
4. **Prosty wykres słupkowy** kosztów (czysty CSS/JS, bez bibliotek).
5. **Edytowalne ceny i sprawności** — panel „Ustawienia" zapisywany w `localStorage` + przycisk „Przywróć domyślne".
6. **Wybór taryfy prądu (G11 / G12w)** — z ceną dzienną/nocną i udziałem energii w nocy.
7. **Kolorowy wskaźnik kosztu zakupu** przy każdym źródle (zielony/żółty/czerwony) — tylko informacyjny.

---

## 3. Anty-funkcje (czego NIE budujemy w MVP)

- ❌ Konta użytkowników / logowanie.
- ❌ Zapis na serwerze / linki do udostępniania (tylko `localStorage`).
- ❌ Płatności (Autopay) — dopiero jeśli wchodzi „Raport PDF" w v2.
- ❌ Live API cen energii / pogody — ceny są **ręcznie edytowalne**.
- ❌ Pełny audyt energetyczny (U-value ścian, okien, mostków cieplnych) — zamiast tego gotowe selektory.
- ❌ Symulacja wielu stref / pięter / godzinowa pogoda.
- ❌ Emisje CO₂ (można dodać w v2 — to tani, lubiany feature).
- ❌ Pełna kolumna „okres zwrotu / TCO" — kolor kosztu zakupu pokazujemy, ale **nie liczymy** zwrotu (v2).

Uzasadnienie: wszystko powyżej to koszt utrzymania i złożoność bez wpływu na core value. Scope trzymamy ciasny.

---

## 4. Model obliczeniowy (fizyka + wzory)

### 4.1 Jednostki i stałe

- 1 kWh = 3,6 MJ.
- Powietrze (dla transparentności; NIE jest podstawą wzoru): gęstość ρ = 1,2 kg/m³, ciepło właściwe
  cₚ = 1005 J/(kg·K) → samo powietrze to ~0,00084 kWh/(m²·K) przy wys. 2,5 m. **To jest pomijalne.**
  Realnie >99% energii „dogrzania" to **masa termiczna budynku** (ściany, podłogi, meble) — stąd współczynnik niżej.

### 4.2 Tryb „Dogrzanie" (jednorazowe nagrzanie wnętrza)

```
ΔT = max(0, T_docelowa − T_początkowa)              // K (guard: nie ujemne)
E_ciepło = A × ΔT × c_bud                            // kWh ciepła dostarczonego do wnętrza
```

`c_bud` — jednostkowe zapotrzebowanie na ciepło (kWh/(m²·K)), zależne od masy budynku:

| Masa budynku | c_bud | Typowy budynek |
| --- | --- | --- |
| Lekka | 0.08 | szkielet, GK, mało masy |
| Średnia | 0.12 | pustak, ocieplony (domyślna) |
| Ciężka | 0.18 | cegła pełna / beton, nieocieplony |

### 4.3 Tryb „Sezon grzewczy" (roczne zapotrzebowanie)

```
E_ciepło = A × wskaźnik_roczny                          // kWh/rok
```

| Standard budynku | wskaźnik (kWh/m²/rok) |
| --- | --- |
| Stary, nieocieplony (przed ~1990) | 180 (typ. 150–220) |
| Średnio ocieplony (1990–2010) | 110 (typ. 90–130) |
| Dobrze ocieplony / nowy (po 2015) | 70 (typ. 60–80) |
| Energooszczędny / pasywny | 40 (typ. 30–45) |

### 4.4 Przeliczenie na paliwo i koszt (wspólne dla obu trybów)

```
dla każdego źródła s:
  η[s]    = sprawność (0..1) lub COP (>1) dla pomp ciepła      // jeden wspólny symbol
  E_paliwo[s] = E_ciepło / η[s]                                // kWh energii końcowej (paliwa)
  zużycie[s]  = E_paliwo[s] / energia_jedn_paliwa[s]           // m³ | kg | kWh
  koszt[s]    = zużycie[s] × cena_jedn[s]                      // zł
```

Wynik sortuj po `koszt` rosnąco. `E_ciepło` pokaż raz jako wspólny nagłówek
(„Zapotrzebowanie na ciepło: 120 kWh" / „8 400 kWh/rok").

### 4.5 Taryfa prądu (dotyczy 3 źródeł elektrycznych: klimatyzacja, pompa ciepła, piec elektrodowy)

```
cena_el = taryfa == "G11" ? cena_G11
                          : udziałNocy × cena_noc + (1 − udziałNocy) × cena_dzień
```

- **G11** (domyślna): `cena_G11 = 1.00 zł/kWh` — jedna cena, brak podziału.
- **G12w**: `cena_dzień = 1.00`, `cena_noc = 0.55`, `udziałNocy = 0.70` (70%) →
  `cena_el = 0.70 × 0.55 + 0.30 × 1.00 = 0.685 zł/kWh`.

`cena_el` **zastępuje** cenę „1.00 zł/kWh" dla trzech źródeł elektrycznych; źródła nieelektryczne
(gaz, pellet, drewno, kominek) są bez zmian. Sortowanie dalej po `koszt`.
`udziałNocy` to uproszczenie — jedna wartość dla wszystkich źródeł elektrycznych; w praktyce pompa ciepła
i piec elektrodowy z buforem mogą grzać głównie w nocy, klimatyzacja (bez bufora) mniej.

---

## 5. Tabela systemów (sprawności, paliwo, ceny średnie PL 2025)

Wszystkie wartości **edytowalne w panelu „Ustawienia"**. Domyślne to **średnie ceny w Polsce 2025
(brutto — z VAT i dystrybucją)**.

| Źródło | η (dogrzanie) | η (sezon) | Paliwo | Energia jedn. paliwa | Cena jedn. (średnia PL 2025) |
| --- | --- | --- | --- | --- | --- |
| Klimatyzacja (powietrze-powietrze) | COP 3.5 | SCOP 3.2 | prąd | 1 kWh | 1.00 zł/kWh |
| Pompa ciepła (powietrze-woda) | COP 4.0 | SCOP 3.8 | prąd | 1 kWh | 1.00 zł/kWh |
| Kocioł gazowy kondensacyjny | 0.95 | 0.95 | gaz ziemny | 10.8 kWh/m³ | 3.13 zł/m³ |
| Piec na pellet | 0.88 | 0.88 | pellet | 4.8 kWh/kg | 1.40 zł/kg |
| Kocioł na drewno (zgazowujący) | 0.90 | 0.90 | drewno liściaste sezonowane | 1700 kWh/m³ (mp) | 500 zł/m³ |
| Kominek (wkład zamknięty) | 0.75 | 0.75 | drewno liściaste sezonowane | 1700 kWh/m³ (mp) | 500 zł/m³ |
| Piec elektrodowy | 0.99 | 0.99 | prąd | 1 kWh | 1.00 zł/kWh |

Uwagi do stałych (nie zgadywać — trzymać te wartości):
- **Prąd (G11)**: 1,00 zł/kWh brutto. URE średnia 2025 = 0,92 zł/kWh; detal G11 brutto 0,97–1,10 zł/kWh.
- **Prąd (G12w)**: cena dzienna 1,00 zł/kWh, cena nocna 0,55 zł/kWh, domyślny udział nocy 70% → efektywna 0,685 zł/kWh.
- **Gaz**: energia **10,8 kWh/m³** (współczynnik konwersji HHV używany w rozliczeniach; sprawność 0,95 liczona
  względem HHV — kocioł kondensacyjny odzyskuje ciepło skraplania). Cena 3,13 zł/m³ ≈ 0,29 zł/kWh brutto
  (zakres ~2,6–3,5 zł/m³).
- **Pellet**: LHV ~4,8 kWh/kg. Średnia pelletu A1 ~1400 zł/t (zakres 1000–1630 zł/t) → 1,40 zł/kg.
- **Drewno**: „metr przestrzenny (mp)" = nasypany/stosowany m³. 1 mp ≈ 0,65 m³ drewna litego;
  drewno liściaste, wilgotność 15–20% → ~1700 kWh/m³(mp). **Jednostkę pokazywać jawnie jako „m³ (mp)"**.
  Cena 500 zł/m³ to liściaste sezonowane (dąb/buk/grab); iglaste 250–350 zł/m³.
- **Kocioł na drewno (zgazowujący)**: η 0,90 (5. klasa / ekoprojekt; Zębiec Wenus Wood 91,7–92,6%,
  źródła 90–92%). **To samo drewno co kominek** (1700 kWh/m³, 500 zł/m³), ale wyższa sprawność → tańszy
  w eksploatacji niż kominek. Wymaga bufora ciepła i ręcznego załadunku — nie mylić z kominkiem.
- **Piec elektrodowy**: η 0,99 — ogrzewanie oporowe, **BEZ COP**. ~1,01 zł/kWh ciepła. „Sprawność >100%"
  to marketing, nie fizyka (Kospel EKCO, Galan; urządzenie 1,5–4,5 tys. zł). Najtańszy w zakupie,
  najdroższy w eksploatacji.
- **Kominek otwarty** (nie wkład) ma sprawność ~0.30–0.40 — jeśli chcesz dodać tę opcję, to osobny wiersz,
  nie podmieniać wartości wkładu.
- **Pompy ciepła**: COP zależy od temperatury zewn. — dlatego dla sezonu używamy **SCOP** (średnia roczna),
  a dla dogrzania wyższego COP punktowego.
- W panelu „Ustawienia" pozwól edytować **cenę w jednostce paliwa** (zł/kWh, zł/m³, zł/kg, zł/m³),
  nie przeliczaj z kWh. Ceny to wartości domyślne — użytkownik może je nadpisać.

### 5.1 Koszt zakupu z montażem (orientacyjnie, PL 2025) — tylko informacyjnie, NIE wpływa na ranking

Kolor pokazujemy przy każdym wierszu tabeli wyników (kropka + krótki opis w tooltip/legendzie).
Ranking nadal sortuje **po koszcie eksploatacji** — koszt zakupu nie zmienia kolejności.

| Źródło | Koszt zakupu + montaż | Kolor |
| --- | --- | --- |
| Piec elektrodowy | 2 000–5 000 zł | 🟢 zielony (tanie) |
| Kominek (wkład zamknięty) | 8 000–15 000 zł | 🟡 żółty (średnie) |
| Kocioł gazowy kondensacyjny | 12 000–20 000 zł | 🟡 żółty (średnie) |
| Piec na pellet | 12 000–35 000 zł | 🟡 żółty (średnie) |
| Kocioł na drewno (z buforem) | 15 000–30 000 zł | 🟡 żółty (średnie) |
| Klimatyzacja (multi-split) | 15 000–30 000 zł | 🟡 żółty (średnie) |
| Pompa ciepła (powietrze-woda) | 35 000–55 000 zł | 🔴 czerwony (drogie) |

Progi (dla spójności, stałe w kodzie): zielony < 10 000 zł, żółty 10 000–30 000 zł, czerwony > 30 000 zł.
Źródła: pompa ciepła 30–50 tys. (klima-t.eu), pellet 12–35 tys. (lokalno.pl), gaz 12–20 tys. (romgaz),
drewno zgazowujący 5–34 tys. (murator/termo-expert), elektrodowy 1,5–4,5 tys. (Kospel/Galan).

---

## 6. UI / struktura strony (jedna strona `index.html`)

```
Header        : logo ParsecLab + tytuł „Kalkulator kosztów ogrzewania" + krótki opis SEO
Sekcja 1 Input:  ┌ Toggle: [Dogrzanie | Sezon grzewczy] ┐
                 ├ Metraż (number, m²)                   ┤
                 ├ Dogrzanie: T_początkowa, T_docelowa, masa budynku (select)
                 ├ Sezon: standard budynku (select)      ┤
Sekcja 2 Ustawienia (collapsible):
                 ├ Taryfa prądu: [G11 | G12w] (select)
                 │   G12w → pokaż: cena dzień, cena noc, udział nocy (%)
                 ├ Tabela cen paliw i sprawności
                 └ „Przywróć domyślne"
Sekcja 3 Wyniki:
                 ├ Nagłówek: „Zapotrzebowanie na ciepło: X kWh"
                 ├ Tabela porównawcza (sort po koszcie) + kolorowa kropka kosztu zakupu przy każdym wierszu
                 ├ Legenda: 🟢 tani w zakupie · 🟡 średni · 🔴 drogi
                 ├ Wykres słupkowy kosztów (CSS)
                 └ Callout: „Najtańsze: <źródło> — <kwota>"
Footer        : notka „Wartości orientacyjne…", link do parseclab.fyi
```

Wymagania techniczne UI:
- Formatowanie liczb: `Intl.NumberFormat('pl-PL', {maximumFractionDigits: …})` — spacja jako separator tysięcy,
  przecinek dziesiętny. Koszty 2 miejsca, kWh/m³/kg wg rozsądku (kWh 0–1 miejsca, m³ 2–3, kg 1–2).
- Reaktywność bez frameworka — zwykły vanilla JS, event `input`, jeden `render()`.
- Wartości wejściowe walidowane (`min`, `step`, guard `ΔT ≤ 0 → wynik 0`, metraż > 0).
- `localStorage` pod kluczem np. `ogrzewanie:ustawienia` — zapis przy zmianie, odczyt przy starcie;
  zapamiętuj też wybór taryfy. Starsze zapisy (bez taryfy) → domyślnie G11.
- Kolory kosztu zakupu: zielony `#16a34a`, żółty `#f59e0b`, czerwony `#dc2626` (dostosuj do motywu).

---

## 7. Technologia i wdrożenie (spójne z Waszym stackiem)

- Nowe repo: **`~/sites/ogrzewanie-kalkulator`**, ten sam wzorzec co `~/sites/website`:
  - `public/index.html`, `public/app.js`, `public/styles.css` — **bez frameworka, bez build stepu**.
  - `wrangler.jsonc` → statyczne assety (jak w `website`), **bez Workera i bez D1** w MVP.
- Ścieżki absolutne (`/styles.css`, `/app.js`).
- Deploy: `npx wrangler pages deploy public --project-name=ogrzewanie-kalkulator`
  (lub Worker static assets jak dotychczas). Konto Cloudflare: `iskanderos85@gmail.com`.
- SEO (to jest kanał pozyskania, nie płatne reklamy):
  - `<title>`: „Kalkulator kosztów ogrzewania 2025 — porównaj pompę ciepła, gaz, pellet, drewno, prąd"
  - `meta description`, `og:` tagi, semantyczny HTML, `lang="pl"`, szybki LCP (bez zewn. skryptów/fontów CDN).
- Własny `AGENTS.md` w repo (krótki) opisujący strukturę i stałe — wzoruj się na `~/sites/website/AGENTS.md`.

---

## 8. Kryteria akceptacji + wektory testowe

Agent MUSI potwierdzić te wyniki (dokładność ±0.1 zł). Domyślne ceny z sekcji 5.

### Test A — Dogrzanie (G11, domyślne)
Input: A=100 m², T_pocz=10°C, T_doc=20°C (ΔT=10 K), masa=średnia (0.12).
`E_ciepło = 100 × 10 × 0.12 = 120 kWh`.

| Źródło | E_paliwo | Zużycie | Koszt |
| --- | --- | --- | --- |
| Pompa ciepła (COP 4.0) | 30.0 kWh | 30.0 kWh | **30.00 zł** |
| Klimatyzacja (COP 3.5) | 34.3 kWh | 34.3 kWh | 34.29 zł |
| Gaz (0.95) | 126.3 kWh | 11.70 m³ | 36.61 zł |
| Kocioł na drewno (0.90) | 133.3 kWh | 0.078 m³ (mp) | 39.22 zł |
| Pellet (0.88) | 136.4 kWh | 28.41 kg | 39.77 zł |
| Kominek (0.75) | 160 kWh | 0.094 m³ (mp) | 47.06 zł |
| Piec elektrodowy (0.99) | 121.2 kWh | 121.2 kWh | 121.21 zł |

### Test B — Sezon (G11, domyślne)
Input: A=120 m², standard=„dobrze ocieplony" (70 kWh/m²/rok).
`E_ciepło = 120 × 70 = 8 400 kWh/rok`.

| Źródło | E_paliwo | Zużycie/rok | Koszt/rok |
| --- | --- | --- | --- |
| Pompa ciepła (SCOP 3.8) | 2 210.5 kWh | 2 210.5 kWh | **2 210.53 zł** |
| Gaz (0.95) | 8 842.1 kWh | 818.71 m³ | 2 562.56 zł |
| Klimatyzacja (SCOP 3.2) | 2 625 kWh | 2 625 kWh | 2 625.00 zł |
| Kocioł na drewno (0.90) | 9 333.3 kWh | 5.49 m³ (mp) | 2 745.10 zł |
| Pellet (0.88) | 9 545.5 kWh | 1 988.64 kg (≈2.0 t) | 2 784.09 zł |
| Kominek (0.75) | 11 200 kWh | 6.59 m³ (mp) | 3 294.12 zł |
| Piec elektrodowy (0.99) | 8 484.8 kWh | 8 484.8 kWh | 8 484.85 zł |

### Test C — Sezon, taryfa G12w (dzień 1.00, noc 0.55, udział nocy 70% → cena_el 0.685)
Ten sam input co Test B (A=120, dobrze ocieplony, E=8 400 kWh/rok). Zmieniają się **tylko 3 źródła elektryczne**:

| Źródło | E_paliwo | Zużycie/rok | Koszt/rok |
| --- | --- | --- | --- |
| Pompa ciepła (SCOP 3.8) | 2 210.5 kWh | 2 210.5 kWh | **1 514.21 zł** |
| Klimatyzacja (SCOP 3.2) | 2 625 kWh | 2 625 kWh | 1 798.13 zł |
| Piec elektrodowy (0.99) | 8 484.8 kWh | 8 484.8 kWh | 5 812.12 zł |
| Gaz (0.95) | 8 842.1 kWh | 818.71 m³ | 2 562.56 zł |
| Kocioł na drewno (0.90) | 9 333.3 kWh | 5.49 m³ (mp) | 2 745.10 zł |
| Pellet (0.88) | 9 545.5 kWh | 1 988.64 kg (≈2.0 t) | 2 784.09 zł |
| Kominek (0.75) | 11 200 kWh | 6.59 m³ (mp) | 3 294.12 zł |

Ranking G12w (najtańszy pierwszy): pompa 1 514,21 < klima 1 798,13 < gaz 2 562,56 < kocioł drewno 2 745,10 < pellet 2 784,09 < kominek 3 294,12 < elektrodowy 5 812,12.

### Testy brzegowe
- `T_doc ≤ T_pocz` → `ΔT=0` → wszystkie koszty 0, bez NaN.
- Metraż `0`/puste → pokaż komunikat walidacji, nie licz.
- Przełączenie G11 ↔ G12w → zmieniają się **tylko** 3 wiersze elektryczne; nieelektryczne bez zmian.
- Zmiana ceny w „Ustawienia" → natychmiastowe przeliczenie + trwałość po odświeżeniu (localStorage).
- „Przywróć domyślne" → wraca do tabeli z sekcji 5 (taryfa G11, ceny domyślne).
- Koszt zakupu: kropka kolorowa + opis przy każdym wierszu; ranking NIE zależy od koloru.

---

## 9. Monetyzacja / kierunek (na później, NIE w MVP)

1. **Free + SEO** (MVP): darmowy, pozycjonuje się na frazy „kalkulator kosztów ogrzewania",
   „pompa ciepła czy gaz", „pellet czy pompa ciepła", „piec elektrodowy czy pompa ciepła". Zero budżetu reklamowego.
2. **v2 — lead-gen / afiliacja**: linki afiliacyjne do dostawców pelletu/pomp ciepła + blok „dopłata Czyste Powietrze".
3. **v2 — pełne TCO / okres zwrotu**: zamiana kolorowego wskaźnika na pełną kolumnę „koszt zakupu + czas zwrotu"
   (już mamy dane z sekcji 5.1; trzeba tylko doliczyć podział kosztu zakupu na lata i porównać z oszczędnością roczną).
4. **v2 — Raport PDF (płatny przez Autopay)**: rozbudowany kosztorys z wykresami; ponownie wykorzystać
   istniejącą integrację Autopay z `website` (ServiceID 228426). Wtedy dochodzi Worker + D1 + szablon PDF.

Na MVP **nie** dokładamy płatności ani kont — core value to samo porównanie.
