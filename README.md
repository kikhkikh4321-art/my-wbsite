# MIZANUTRA — Algerian Clinical Nutrition & Food Encyclopedia

**MIZANUTRA** (*Where Food Meets Science*) is a fully static, frontend-only trilingual (**English / French / Arabic with full RTL**) Algerian clinical nutrition and culinary composition website designed for **GitHub Pages** hosting. There is no backend server, no database, no user account system, and no admin panel.

---

## ملخص بالعربية (Arabic Summary)

**ميزانوترا (MIZANUTRA)** موقع ويب ثابت (Frontend فقط بدون خادم أو لوحة تحكّم أو حسابات) ثلاثي اللغات (العربية مع اتجاه RTL، الفرنسية، الإنجليزية) مخصص للتغذية السريرية وموسوعة الأطباق والمكونات الغذائية الجزائرية:
- يضم موسوعة الأطباق الجزائرية، جداول التركيب الغذائي لكل 100 غرام، 12 حاسبة سريرية، منشئ الوصفات، أداة المقارنة، المكتبة العلمية والمقالات، دليل رمضان، وأدلة الأمراض (مسودات بانتظار المراجعة السريرية).
- يتم حفظ مفكرة الوجبات اليومية والإعدادات محلياً في المتصفح (`localStorage`) فقط وعلى هذا الجهاز وحده.
- البيانات المرجعية يُحدّثها صاحب الموقع مباشرة ضمن الشيفرة المصدرية (`src/data`).
- جاهز للنشر المباشر على **GitHub Pages** عبر `npm run build` وسير العمل `.github/workflows/ci.yml`.

---

## Features Included

- **Algerian Dishes Encyclopedia** & **Food Composition Tables** (raw and cooked kept separate; missing values shown as *Unavailable*, never `0`).
- **12 Clinical Nutrition Calculators** for adults (BMI, BMR, TDEE, macros, protein, hydration, mineral tiers, etc.).
- **Interactive Recipe Builder** & **Side-by-Side Food Comparison**.
- **Daily Meal Diary** stored locally in your browser via `localStorage` only (no cloud sync; data stays on this device).
- **Scientific Library**, **Articles & Lessons**, **Ramadan Nutrition Guide**, **Condition Guides** (draft, pending clinical review), **Global Search**, **EN/FR/AR with RTL**, **Dark/Light Mode**, **PWA Support**, and **Medical Disclaimer**.

## Data Source Policy

There is no admin dashboard or online database. Content and reference datasets are curated in `src/data/` and updated directly by the site owner. Missing nutrients remain `null` and display as *Unavailable*. Records without a verified entry in `src/data/reviewers.ts` display *"Not yet expert-reviewed"*.

---

## Local Development & Build

```bash
npm install
npm run dev      # Start local Vite dev server
npm run lint     # Type-check with TypeScript
npm run build    # Build static site into ./dist
npm run preview  # Preview the production ./dist build locally
```

The app builds with relative paths (`base: './'`) and hash-based routing (`#/...`) plus a `public/404.html` fallback so refreshes and subpaths work cleanly on GitHub Pages (including project pages such as `https://<username>.github.io/<repo>/`).

---

## Deploying to GitHub Pages

1. Push this repository to GitHub (branch `main` or `master`).
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. The workflow in `.github/workflows/ci.yml` automatically runs type-checking, builds `./dist`, and deploys via `actions/deploy-pages`.
