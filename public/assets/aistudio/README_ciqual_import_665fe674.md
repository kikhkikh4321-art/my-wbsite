# Ciqual 2025 import notes (MIZANUTRA)

Source: Anses. 2025. Ciqual French food composition table, https://doi.org/10.5281/zenodo.17550133
File used: Table_Ciqual_2025_ENG_2025_11_03.xlsx (3,484 foods, 74 components). Version date: 2025-11-03.
Licence: Open Licence. Source and version date must be shown; values must not be altered or misrepresented.

## Files
- ciqual_core_foods.csv: 1,865 plain foods (vegetables, fruits, legumes, nuts and seeds, tubers, cereals/grains/flours/bread, meat, eggs, fish and seafood, dairy, fats and oils, herbs and spices, seaweed, salt).
- ciqual_extended_foods.csv: 948 processed or composite foods (drinks, sauces, biscuits and pastry, sweets, breakfast cereals, deli meat, fish products). Keep them in a separate section so they never mix with plain foods.
- Not included: baby food, alcoholic drinks, bottled waters (may name brands), French dishes/sandwiches/pizzas/soups, ice cream, cereal bars, other confectionery.

## Value rules (follow the Ciqual documentation)
- Every number is per 100 g of edible portion, copied from the source. The only conversion done: decimal comma -> decimal point.
- Empty cell = the value is missing in Ciqual. Display "Unavailable". NEVER treat it as 0.
- `qualifiers` column keeps "traces" and "<x" results exactly (example: sodium_mg:<10). Show them as "traces" or "< x", never as a number.
- Raw and cooked foods are separate rows. The full original English name is the identity of the row; do not shorten, merge or rename it.
- `state_from_name` is only a keyword hint taken from the name (raw, boiled, canned...). The name itself is authoritative.
- `is_average_of_products` = yes means an average of several products: show a badge.
- `is_prepacked_product` = yes means a retail prepacked product: show a badge.
- `already_cited_in_site` = yes means the site already mentions this Ciqual code in an existing entry: do not create a second entry without review.
- name_fr is empty: fill it from the French Ciqual file (alim_nom_fr) by alim_code. name_ar is empty on purpose: add only human-verified Arabic names.
- Energy columns are the EU 1169/2011 values; `protein_g` uses Jones factors, `protein_crude_g` uses N x 6.25. Do not mix them.
- Fibre is NOT included in carbs_g in Ciqual.

## Not in the Excel file
Confidence codes (A to D) and per-value sources exist only in the XML files (compo_2025_11_03.xml, sources_2025_11_03.xml). Optional: download them to show data quality per value.

## Update: French and Arabic names
- name_fr: official Ciqual 2025 French names (alim_nom_fr_2025) taken from the Anses file "Evolutions_aliments_Ciqual_2020_2025.xlsx", matched by alim_code (100% matched). Not edited.
- name_ar: NOT official. Composed by dictionary from the English name (base food + each qualifier). A row gets an Arabic name only if EVERY part of its English name has a known translation; otherwise it stays empty (fall back to FR/EN). No guessing.
- name_ar_status = machine_composed_needs_review. Show these with a small "automatic translation" badge until reviewed. Use arabic_names_review.csv to review (columns reviewer_verdict, corrected_name_ar) and arabic_missing_terms.csv to fill missing terms.
- search_terms: pipe-separated words to match in search (French name, Arabic name, English spelling variants such as chickpea, aubergine).
- Rows mentioning pork or alcohol-related items exist in the source data. Add a filter or label if the site audience requires it.
- The extended file has almost no Arabic names (processed foods were not translated).
