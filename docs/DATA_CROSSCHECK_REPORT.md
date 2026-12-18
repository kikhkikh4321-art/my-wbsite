# MIZANUTRA Reference Data Crosscheck Report

Generated for Phase 0 (Data Integrity and Honesty).  
Verification command: `npm run crosscheck:data` (against `docs/crosscheck-reference-sample.csv`).

---

## 1. Reference Table & Origin Audit (`reference_table` vs `laboratory_measured`)

- **Algerian laboratory food assays (`laboratory_measured`)**: **0 records**. All USDA FoodData Central (SR Legacy) and ANSES CIQUAL food records were migrated from the misleading `laboratory_measured` label to `reference_table`, reflecting that they come from published US/French composition tables rather than wet-lab chemical analyses of Algerian cultivars.
- **Total `reference_table` foods checked in sample CSV**: **48 foods** (28 baseline foods + 20 encyclopedia foods carrying USDA FDC / CIQUAL IDs).

### Verified Reference Table Matches
- **47 of 48** referenced foods match their cited USDA FoodData Central SR Legacy (`fdcId`) or ANSES CIQUAL (`id`) descriptor and macronutrient/mineral values within tolerance (`±1 kcal`, `±0.2 g` macros, `±2 mg` Na/K).
- Examples verified in `docs/crosscheck-reference-sample.csv`:
  - `semolina-durum-raw` → USDA FDC `#170286` (360 kcal, 12.7 g protein, 72.8 g carbs, 1.1 g fat)
  - `couscous-semolina-cooked` → USDA FDC `#169700` (112 kcal, 3.8 g protein, 23.2 g carbs, 0.2 g fat)
  - `zucchini-cooked` → USDA FDC `#169292` (15 kcal, 1.14 g protein, 2.69 g carbs, 264 mg K)
  - `packaged-canned-sardines` → USDA FDC `#175139` (208 kcal, 24.6 g protein, 307 mg Na, 397 mg K)
  - `sardines-raw` (`#26007`), `sardines-grilled-cooked` (`#26008`), `milk-semi-skim` (`#19041`), `yogurt-plain-natural` (`#19593`), `merguez-sausage-cooked` (`#30150`), `sea-bream-cooked` (`#26032`), `harissa-chili-paste` (`#11153`) → ANSES CIQUAL.

### Identified Specification Mismatch (`specificationConfirmed: false`)
1. **`green-olives-brined`** ("Green Olives, Brined/Cured (Zitoune)")
   - **Cited ID**: `USDA FoodData Central #169094`
   - **True USDA #169094 Descriptor**: *"Olives, ripe, canned (small-extra large)"* (115 kcal, 10.7 g fat, 735 mg sodium per 100 g).
   - **Catalog Values**: 145 kcal, 15.3 g fat, 1556 mg sodium per 100 g (green pickled/brined olives profile).
   - **Remediation Applied**: Flagged with `specificationConfirmed: false` and localized `specification` warning displayed visibly in the Food Database detail view and validation warnings until replaced with a verified green brined olive reference (e.g., USDA FDC `#169092` or ANSES CIQUAL brined green olive entry verified by a human editor).

---

## 2. Composite Dish Audit (`ingredient_calculated` vs `estimated`)

- **5 Ingredient-Calculated Baseline Dishes**:
  - `couscous-algerois` (350 g)
  - `couscous-kabyle` (320 g)
  - `chorba-frik` (350 g) — uses documented proxy `USDA #170287` (cooked bulgur) for *frik* with localized `proxyNote`.
  - `harira-oranaise` (350 g)
  - `chakhchoukha-biskria` (340 g)
  - All 5 sum ingredient weights within ±2% of `servingSizeG`, include explicit `saltAssumption` metadata (`1.0–1.5 g` added table salt `#173468` per serving), and surface sodium `min–max` ranges plus hypertension/CKD upper-bound alerts.
- **9 Baseline Dishes Without Weighed Recipes (`estimated`)**:
  - `rechta-algeroise`, `tajine-zitoune`, `dolma-courgette`, `loubia-bida`, `karantika`, `mtewem`, `berkoukes`, `bourek-annabi`, `tamina`.
  - Marked `dataOrigin: 'estimated'` with visible UI notice: *"Approximate value — no verified recipe or laboratory analysis yet"*.

---

## 3. Research-Needed Records (`research_needed`)

- **4 Encyclopedia Dishes**: `zviti-bousaadi`, `aich-el-har-aures`, `taguella-hoggar`, `mardoud-saharien`.
- **5 Encyclopedia Foods**: `raib-fermented-milk`, `klila-dried-cheese`, `cherbet-lemon-drink`, `ras-el-hanout-spice`, `gueddid-dried-meat`.
- All 9 records return `null` (`"Unavailable"`) across every nutrient in public UI, totals, search, compare, calculators, JSON-LD, and `/api/encyclopedia/public`. Draft numbers are preserved strictly in admin-only `provisionalPer100g`.
