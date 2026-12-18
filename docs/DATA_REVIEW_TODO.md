# MIZANUTRA — Human Expert Data Review TODO

This checklist tracks all scientific, clinical, and editorial items that **cannot be auto-generated** and require verification or primary input by qualified human nutrition researchers / registered dietitians.

---

## 1. Verified Clinical Reviewer Allow-List (`src/data/reviewers.ts`)
- `EXPERT_REVIEWERS` ships **empty** (`[]`).
- Add credentialed reviewers `{ id, name, credentials, licenseOrAffiliation, addedAt }` and link matching admin user accounts (`reviewerId`) before issuing any `review` attestation via the admin API/UI.
- Every record currently shows *"Not yet expert-reviewed"* in EN/FR/AR.

---

## 2. Dishes & Foods Lacking Verified Recipes or Structured Sources (`dataOrigin: 'estimated'`)

### Baseline Dishes (`src/data/algerianDishes.ts` — 9 dishes)
Standardized ingredient lists (weights summing to `servingSizeG ± 2%`, FDC/CIQUAL references, cooking yield, and added salt basis) via `assumedRecipe` and structured `source` metadata are required before promotion to `ingredient_calculated`:
1. `rechta-algeroise` (340 g)
2. `tajine-zitoune` (280 g) — note: olive desalting sodium retention factor needs validation
3. `dolma-courgette` (300 g)
4. `loubia-bida` (320 g)
5. `karantika` (200 g)
6. `mtewem` (260 g)
7. `berkoukes` (350 g)
8. `bourek-annabi` (145 g)
9. `tamina` (60 g)

### Encyclopedia Dishes (`src/data/algerianEncyclopediaDishes.ts` — 44 `estimated` dishes)
Every dish below currently relies on literature/culinary approximations without verified weighed recipes (`assumedRecipe`) or structured `source` citations (`MISSING_SOURCE_METADATA`):
1. `trida-constantinoise` (320 g)
2. `tlitli-boufarik` (320 g)
3. `tajine-hloue` (180 g)
4. `mhamsa-bouillon` (320 g)
5. `chakhchoukha-dhfar` (340 g)
6. `couscous-rouge-merguez` (360 g)
7. `couscous-poisson` (350 g)
8. `dolma-batata-artichaut` (280 g)
9. `mtewem-rouge` (260 g)
10. `chtitha-djedj` (250 g)
11. `chtitha-batata` (260 g)
12. `kebda-mchermla` (180 g)
13. `sfiria-algeroise` (250 g)
14. `tajine-el-bey` (200 g)
15. `dobara-biskria` (300 g)
16. `tikourbabine-kabyle` (320 g)
17. `couscous-mzab` (340 g)
18. `mesfouf-petits-pois` (240 g)
19. `kesra-rakhsis` (90 g)
20. `matlouh-pain-tajine` (100 g)
21. `khobz-eddar` (85 g)
22. `mhadjeb-traditionnels` (165 g)
23. `msemmen-feuilletes` (110 g)
24. `bradj-mbardja` (75 g)
25. `kesra-chair-orge` (90 g)
26. `baghrir-algerien` (120 g)
27. `sfenj-traditionnel` (80 g)
28. `chorba-beida` (300 g)
29. `djari-constantinois` (300 g)
30. `chorba-adas-lentilles` (300 g)
31. `chorba-loubia-soupe` (300 g)
32. `hsou-tchicha-orge` (280 g)
33. `makroud-el-koucha` (50 g)
34. `makroud-el-makla` (55 g)
35. `kalb-el-louz` (95 g)
36. `griwech-miel` (45 g)
37. `tcharek-msaker` (40 g)
38. `ghribia-amande` (35 g)
39. `baklawa-algeroise` (50 g)
40. `zlabia-boufarik` (65 g)
41. `mchewek-amandes` (35 g)
42. `dziriettes` (45 g)
43. `rfis-tounsi` (50 g)
44. `rfis-constantinois` (110 g)

### Estimated Encyclopedia Foods (`src/data/algerianEncyclopediaFoods.ts` — 6 foods)
- `whole-wheat-couscous-cooked` (180 g)
- `ghars-date-paste` (30 g)
- `lben-fermented-buttermilk` (240 mL)
- `jben-fresh-cheese` (50 g)
- `mint-tea-sweetened` (150 mL)
- `nigella-seeds-raw` (5 g)

---

## 3. Records Masked as `research_needed` (Currently `"Unavailable"` Publicly)
Laboratory assays or validated regional recipes are required to promote these **9 records** out of `research_needed`:

### Dishes (4)
- `zviti-bousaadi` (260 g)
- `aich-el-har-aures` (340 g)
- `taguella-hoggar` (280 g)
- `mardoud-saharien` (320 g)

### Foods (5)
- `raib-fermented-milk` (200 g)
- `klila-dried-cheese` (20 g)
- `cherbet-lemon-drink` (200 mL)
- `ras-el-hanout-spice` (4 g)
- `gueddid-dried-meat` (35 g)

*(Draft estimates remain stored privately in `provisionalPer100g` for reviewer reference inside the authenticated admin editor.)*

---

## 4. Renal Mineral Gaps (`potassiumMg === null` or `phosphorusMg === null`)
Public records retain `null` (rendered as `"Unavailable"`, never `0`) whenever potassium (`potassiumMg`) or phosphorus (`phosphorusMg`) lack verified values:

### Summary Counts (out of 60 foods + 62 dishes = 122 catalog entries)
- **Public `per100g.potassiumMg === null`**: **9 records** (**5 foods**, **4 dishes** — all `research_needed`).
- **Public `per100g.phosphorusMg === null`**: **9 records** (**5 foods**, **4 dishes** — all `research_needed`).
- **Underlying `provisionalPer100g.potassiumMg === null`**: **7 records** (**3 foods**, **4 dishes**).
- **Underlying `provisionalPer100g.phosphorusMg === null`**: **9 records** (**5 foods**, **4 dishes**).

### Full List of Foods Missing Potassium and/or Phosphorus (5 foods)
1. `raib-fermented-milk` — public `potassiumMg: null`, `phosphorusMg: null` *(provisional has `potassiumMg: 150`, `phosphorusMg: null`)*
2. `klila-dried-cheese` — public & provisional `potassiumMg: null`, `phosphorusMg: null`
3. `cherbet-lemon-drink` — public `potassiumMg: null`, `phosphorusMg: null` *(provisional has `potassiumMg: 24`, `phosphorusMg: null`)*
4. `ras-el-hanout-spice` — public & provisional `potassiumMg: null`, `phosphorusMg: null`
5. `gueddid-dried-meat` — public & provisional `potassiumMg: null`, `phosphorusMg: null`

### Full List of Dishes Missing Potassium and/or Phosphorus (4 dishes)
1. `zviti-bousaadi` — public & provisional `potassiumMg: null`, `phosphorusMg: null`
2. `aich-el-har-aures` — public & provisional `potassiumMg: null`, `phosphorusMg: null`
3. `taguella-hoggar` — public & provisional `potassiumMg: null`, `phosphorusMg: null`
4. `mardoud-saharien` — public & provisional `potassiumMg: null`, `phosphorusMg: null`

---

## 5. Reference Table Mismatches, Unconfirmed Specifications & Missing Citations
13 food records carry `specificationConfirmed: false` (`UNCONFIRMED_SPECIFICATION`) across `src/data/foodComposition.ts` and `src/data/algerianEncyclopediaFoods.ts`:
- **`green-olives-brined`**: Currently linked to USDA FDC `#169094` (*Olives, ripe, canned*), flagged with `specificationConfirmed: false`. Replace with an exact brined green olive composition source (and check CIQUAL / Algerian cultivar brine sodium range).
- **`frik-wheat-raw` & `chorba-frik`**: `frik-wheat-raw` lacks a single exact FDC ID (`specificationConfirmed: false`; cites generic `"USDA FDC / FAO INFOODS Whole Grains"`), and `chorba-frik` uses cooked bulgur (`#170287`) as a documented proxy for roasted green wheat (*frik*). Replace with primary lab composition of Algerian *frik* when available.
- **Estimated & Research-Needed Proxy Specifications (11 foods)**: `whole-wheat-couscous-cooked`, `ghars-date-paste`, `lben-fermented-buttermilk`, `jben-fresh-cheese`, `mint-tea-sweetened`, `nigella-seeds-raw`, `raib-fermented-milk`, `klila-dried-cheese`, `cherbet-lemon-drink`, `ras-el-hanout-spice`, and `gueddid-dried-meat` carry explicit `specificationConfirmed: false` caveats pending Algerian analytical verification.
- **Retrieval dates (`source.retrievedAt`)**: Currently `null` on static reference records; populate exact `YYYY-MM-DD` access dates during the editorial verification pass.

---

## 6. Sodium & Added-Salt Variability (`nutrientRanges` + `saltAssumption`)
- The 5 `ingredient_calculated` baseline dishes include `saltAssumption` (`1.0–1.5 g` added table salt `#173468`) and `nutrientRanges.sodiumMg`.
- Add empirical household vs restaurant/street-food `sodiumMg` ranges and `saltAssumption` entries for remaining dishes (especially `tajine-zitoune`, `bourek-annabi`, `karantika`, `loubia-bida`, `mtewem`, and commercial/bakery breads) using the admin panel once field measurements or validated recipes exist.

---

## 7. Direct Algerian Laboratory Composition (`laboratory_measured`)
- **0 records** currently qualify for `laboratory_measured`. Only assign this origin once primary wet-lab analytical publications or accredited laboratory certificates for Algerian food samples are entered with full citation metadata.
