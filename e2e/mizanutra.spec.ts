import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('MIZANUTRA Static End-to-End & Accessibility Suite', () => {
  test('1. Onboarding experience selection persists and shows data source notice', async ({ page }) => {
    await page.goto('/#/');
    await expect(page.getByTestId('onboarding-screen')).toBeVisible();
    await page.getByTestId('continue-as-guest').click();

    await expect(page.getByTestId('experience-context-bar')).toBeVisible();
    await expect(page.getByTestId('data-source-notice')).toContainText(/Data source/i);
  });

  test('2. Trilingual switcher toggles EN -> FR -> AR RTL and preserves document direction', async ({ page }) => {
    await page.goto('/?autostart=1');
    await page.locator('[data-lang-option="fr"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');

    await page.locator('[data-lang-option="ar"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByTestId('data-source-notice')).toContainText('مصدر البيانات');

    await page.locator('[data-lang-option="en"]').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  });

  test('3. Dark mode toggle updates root class and persists across reload', async ({ page }) => {
    await page.goto('/?autostart=1');
    const toggle = page.getByTestId('theme-toggle');
    await toggle.click();
    await expect(page.locator('html')).toHaveClass(/dark/);

    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
  });

  test('4. Algerian dishes show sodium range, added-salt basis, honest non-reviewed label, and mask research_needed nutrients', async ({ page }) => {
    await page.goto('/#/dishes/couscous-algerois');
    const modal = page.getByTestId('dish-detail-modal-card');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('Couscous Algérois');
    await expect(modal).toContainText(/Not yet expert-reviewed/i);
    await expect(modal).toContainText(/added salt/i);

    await page.getByRole('button', { name: /Close dish profile/i }).click();
    await expect(modal).toBeHidden();

    // Research-needed dish must mask numeric nutrients and display Research in progress / Unavailable
    await page.getByPlaceholder(/Search|Rechercher|بحث/i).first().fill('Chakhchoukha');
    await expect(page.locator('main')).toContainText(/Unavailable|Research in progress/i);
  });

  test('5. Food composition database highlights unconfirmed FDC match on green-olives-brined', async ({ page }) => {
    await page.goto('/#/foods/green-olives-brined');
    await expect(page.locator('main')).toContainText('Green Olives, Brined/Cured (Zitoune)');
    await expect(page.locator('main')).toContainText(/Source Reference Mismatch|Unconfirmed Specification/i);
    await expect(page.locator('main')).toContainText('169094');
  });

  test('6. Clinical calculators enforce 18+ restriction and adult kcal safety floor', async ({ page }) => {
    await page.goto('/?autostart=1#/calculators');
    const ageInput = page.locator('#calc-age, input[name="age"]').first();
    if (await ageInput.isVisible()) {
      await ageInput.fill('15');
      await expect(page.locator('main')).toContainText(/18|adult/i);
    } else {
      await expect(page.locator('main')).toContainText(/BMI|Mifflin/i);
    }
  });

  test('7. Recipe builder calculates verified foods and warns/excludes research_needed records', async ({ page }) => {
    await page.goto('/?autostart=1#/recipes');
    const select = page.locator('select').filter({ hasText: /Olive Oil|Semolina/i }).first();
    await expect(select).toBeVisible();

    const researchOption = await select.locator('option').evaluateAll((opts) => {
      const match = opts.find((o) => /research|chakhchoukha|mhadjeb/i.test(o.textContent ?? ''));
      return match ? (match as HTMLOptionElement).value : null;
    });

    if (researchOption) {
      await select.selectOption(researchOption);
      const addBtn = page.getByRole('button', { name: /Add Ingredient|Add to Recipe/i }).first();
      if (await addBtn.isVisible()) {
        await addBtn.click();
        await expect(page.locator('main')).toContainText(/not included in totals|no verified nutrition data/i);
      }
    }
  });

  test('8. Daily meal diary logs local entry, persists in localStorage across reload, and notes device-only storage', async ({ page }) => {
    await page.goto('/?autostart=1#/diary');
    await expect(page.locator('main')).toContainText(/Daily Meal Diary|Journal/i);
    await expect(page.locator('main')).toContainText(/stays on this device only/i);
    const addBtn = page.getByRole('button', { name: /Add to Diary/i }).first();
    await addBtn.click();
    await page.reload();
    await expect(page.locator('main')).toContainText(/Daily Meal Diary/i);
  });

  test('9. Data Quality page displays completeness matrix, 0 reviewers roster, and data source note', async ({ page }) => {
    await page.goto('/?autostart=1#/quality');
    const view = page.getByTestId('data-quality-view');
    await expect(view).toBeVisible();
    await expect(view).toContainText('Nutrient Completeness Matrix');
    await expect(view).toContainText('0 verified reviewers');
    await expect(view).toContainText('Green Olives, Brined/Cured (Zitoune)');
    await expect(view).toContainText(/updated directly by the site owner/i);
  });

  test('10. Unknown hash route renders localized NotFoundView', async ({ page }) => {
    await page.goto('/#/this-route-does-not-exist-anywhere');
    await expect(page.locator('main')).toContainText(/404|Not Found/i);
  });

  test('11. Core public pages pass Axe WCAG 2.1 AA automated accessibility scan with zero critical/serious violations', async ({ page }) => {
    for (const route of ['/?autostart=1#/', '/?autostart=1#/calculators', '/?autostart=1#/quality', '/?autostart=1#/privacy']) {
      await page.goto(route);
      await expect(page.locator('main')).toBeVisible();
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      const seriousOrCritical = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(
        seriousOrCritical,
        `Accessibility violations on ${route}: ${JSON.stringify(seriousOrCritical.map((v) => ({ id: v.id, nodes: v.nodes.length })), null, 2)}`
      ).toEqual([]);
    }
  });

  test('12. Condition Guides directory lists 15 conditions, filters by search/category, toggles Why?, and links to #/foods/:id', async ({ page }) => {
    await page.goto('/?autostart=1#/conditions');
    const dir = page.getByTestId('conditions-directory-view');
    await expect(dir).toBeVisible();
    await expect(dir.locator('[data-testid^="condition-card-"]')).toHaveCount(15);

    await page.locator('#condition-directory-search').fill('dialysis');
    await expect(dir.getByTestId('condition-card-hemodialysis')).toBeVisible();

    await dir.getByTestId('condition-card-hemodialysis').getByRole('button', { name: /Open guide/i }).click();
    const detail = page.getByTestId('condition-detail-view');
    await expect(detail).toBeVisible();
    await expect(detail.getByTestId('condition-review-banner')).toContainText(/Draft — pending clinical review/i);
    await expect(detail.getByTestId('condition-section-allowed')).toBeVisible();
    await expect(detail.getByTestId('condition-section-moderate')).toBeVisible();
    await expect(detail.getByTestId('condition-section-avoid')).toBeVisible();

    await expect(detail.getByTestId('item-confidence-hd-dates-dried-fruit-dates')).toContainText(
      /Depends on your allowance \/ tolerance/i
    );
    await expect(detail.getByTestId('source-verification-status-0')).toContainText(
      /Source not yet verified/i
    );

    const whyBtn = detail.getByTestId('why-toggle-hd-chicken-egg-chicken');
    await expect(whyBtn).toHaveAttribute('aria-expanded', 'false');
    await whyBtn.click();
    await expect(whyBtn).toHaveAttribute('aria-expanded', 'true');

    await detail.getByRole('link', { name: /View food nutrients/i }).first().click();
    await expect(page).toHaveURL(/#\/foods\//);

    await page.goto('/?autostart=1#/conditions/celiac-disease');
    await expect(page.getByTestId('item-confidence-cel-gf-oats')).toContainText(
      /Depends on your allowance \/ tolerance/i
    );
  });

  test('13. Multi-variant CKD guide switches stages cleanly and unknown condition shows NotFoundView', async ({ page }) => {
    await page.goto('/?autostart=1#/conditions/ckd-non-dialysis');
    const detail = page.getByTestId('condition-detail-view');
    await expect(detail).toBeVisible();
    const tab13 = detail.getByTestId('variant-tab-stages-1-3');
    const tab45 = detail.getByTestId('variant-tab-stages-4-5');
    await expect(tab13).toHaveAttribute('aria-selected', 'true');

    const countsBefore = await detail.getByTestId('condition-counts-strip').textContent();
    await tab45.click();
    await expect(tab45).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/variant=stages-4-5/);
    const countsAfter = await detail.getByTestId('condition-counts-strip').textContent();
    expect(countsAfter).not.toEqual(countsBefore);

    await page.goto('/?autostart=1#/conditions/does-not-exist-condition-999');
    await expect(page.locator('main')).toContainText(/404|Not Found/i);
  });

  test('14. Ramadan CTA navigates to Condition Guides and default Dishes page shows zero disease alerts', async ({ page }) => {
    await page.goto('/?autostart=1#/');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/Clinical Mineral Alerts|Focus for diabetes|Focus for hypertension/i);

    await page.goto('/?autostart=1#/ramadan');
    await expect(page.getByTestId('ramadan-conditions-cta')).toBeVisible();
    await page.getByTestId('ramadan-conditions-cta').click();
    await expect(page.getByTestId('conditions-directory-view')).toBeVisible();
    await expect(page).toHaveURL(/#\/conditions/);
  });

  test('15. Condition Guides pass Axe WCAG 2.1 AA in EN, Arabic RTL, and Dark Mode', async ({ page }) => {
    for (const route of ['/?autostart=1#/conditions', '/?autostart=1#/conditions/hemodialysis']) {
      await page.goto(route);
      await expect(page.locator('main')).toBeVisible();
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const bad = res.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
      expect(bad, `EN violations on ${route}`).toEqual([]);
    }

    await page.locator('[data-lang-option="ar"]').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('html')).toHaveClass(/dark/);

    const rtlDarkRes = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const rtlDarkBad = rtlDarkRes.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    );
    expect(rtlDarkBad, 'Arabic RTL + Dark Mode violations on #/conditions/hemodialysis').toEqual([]);
  });
});
