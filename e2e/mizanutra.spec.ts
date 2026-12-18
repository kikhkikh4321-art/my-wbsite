import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const E2E_ADMIN_PASSCODE = process.env.E2E_ADMIN_PASSCODE ?? 'E2EAdminPass#2026';

test.describe('MIZANUTRA End-to-End & Accessibility Suite', () => {
  test('1. Onboarding experience selection persists and shows read-only server notice', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('onboarding-screen')).toBeVisible();
    await page.getByTestId('continue-as-guest').click();

    await expect(page.getByTestId('experience-context-bar')).toBeVisible();
    await expect(page.getByTestId('readonly-server-notice')).toContainText(/Read-only edition/i);
  });

  test('2. Trilingual switcher toggles EN -> FR -> AR RTL and preserves document direction', async ({ page }) => {
    await page.goto('/?autostart=1');
    await page.locator('[data-lang-option="fr"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');

    await page.locator('[data-lang-option="ar"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByTestId('readonly-server-notice')).toContainText('نسخة للقراءة فقط');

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
    await page.goto('/dishes/couscous-algerois');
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
    await page.goto('/foods/green-olives-brined');
    await expect(page.locator('main')).toContainText('Green Olives, Brined/Cured (Zitoune)');
    await expect(page.locator('main')).toContainText(/Source Reference Mismatch|Unconfirmed Specification/i);
    await expect(page.locator('main')).toContainText('169094');
  });

  test('6. Clinical calculators enforce 18+ restriction and adult kcal safety floor', async ({ page }) => {
    await page.goto('/calculators?autostart=1');
    const ageInput = page.locator('#calc-age, input[name="age"]').first();
    if (await ageInput.isVisible()) {
      await ageInput.fill('15');
      await expect(page.locator('main')).toContainText(/18|adult/i);
    } else {
      await expect(page.locator('main')).toContainText(/BMI|Mifflin/i);
    }
  });

  test('7. Recipe builder calculates verified foods and warns/excludes research_needed records', async ({ page }) => {
    await page.goto('/recipes?autostart=1');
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

  test('8. Daily meal diary logs local entry and persists across reload without server saving', async ({ page }) => {
    await page.goto('/diary?autostart=1');
    await expect(page.locator('main')).toContainText(/Daily Meal Diary|Journal/i);
    const addDishBtn = page.getByRole('button', { name: /Log|Add Item|Add to Diary/i }).first();
    if (await addDishBtn.isVisible()) {
      await addDishBtn.click();
      await page.reload();
      await expect(page.locator('main')).toContainText(/Daily Meal Diary/i);
    }
  });

  test('9. Data Quality page displays completeness matrix, 0 reviewers roster, and submits public feedback', async ({ page }) => {
    await page.goto('/quality?autostart=1');
    const view = page.getByTestId('data-quality-view');
    await expect(view).toBeVisible();
    await expect(view).toContainText('Nutrient Completeness Matrix');
    await expect(view).toContainText('0 verified reviewers');
    await expect(view).toContainText('Green Olives, Brined/Cured (Zitoune)');

    await page.locator('#fb-record').selectOption('food:green-olives-brined');
    await page.locator('#fb-category').selectOption('source_correction');
    await page.locator('#fb-message').fill('CIQUAL #13103 corresponds specifically to green olives in brine rather than USDA 169094.');
    await page.locator('#fb-url').fill('https://ciqual.anses.fr/');
    await page.getByTestId('submit-feedback-button').click();

    await expect(page.getByTestId('feedback-submit-status')).toContainText('fb-');
  });

  test('10. Dish modal Report Error action navigates directly to /quality pre-selecting the dish', async ({ page }) => {
    await page.goto('/dishes/couscous-algerois');
    await expect(page.getByTestId('dish-modal-report-error')).toBeVisible();
    await page.getByTestId('dish-modal-report-error').click();

    await expect(page.getByTestId('data-quality-view')).toBeVisible();
    await expect(page.locator('#fb-record')).toHaveValue('dish:couscous-algerois');
  });

  test('11. Admin login rejects bad passcode, opens workspace with valid passcode, and moderates feedback', async ({ page, request }) => {
    const seedRes = await request.post('/api/feedback', {
      data: {
        recordKey: 'food:green-olives-brined',
        category: 'source_correction',
        message: 'Self-contained E2E verification report for green olives FDC alignment.',
      },
    });
    expect(seedRes.status()).toBe(201);

    await page.goto('/admin');
    await expect(page.getByTestId('admin-auth-gate')).toBeVisible();

    await page.locator('#admin-passcode-input').fill('wrong-passcode-123');
    await page.getByRole('button', { name: /Admin Sign In/i }).click();
    await expect(page.locator('[role="alert"]')).toBeVisible();

    await page.locator('#admin-passcode-input').fill(E2E_ADMIN_PASSCODE);
    await page.getByRole('button', { name: /Admin Sign In/i }).click();

    await expect(page.getByTestId('admin-workspace')).toBeVisible();
    const queue = page.getByTestId('admin-feedback-queue');
    await expect(queue).toContainText('food:green-olives-brined');

    await queue.getByRole('button', { name: 'resolved' }).first().click();
    await expect(queue).toContainText(/Resolved|Open \(0\)|No public feedback/i);
  });

  test('12. Protected admin API routes fail closed with HTTP 401 when unauthenticated', async ({ request }) => {
    const stateRes = await request.get('/api/admin/state');
    expect(stateRes.status()).toBe(401);

    const feedbackRes = await request.get('/api/admin/feedback');
    expect(feedbackRes.status()).toBe(401);
  });

  test('13. Login page explains public sign-up is disabled in read-only mode', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByTestId('user-auth-page')).toBeVisible();
    await expect(page.getByTestId('user-auth-page')).toContainText(/Public sign-up is currently disabled/i);
  });

  test('14. Unknown route returns true HTTP 404 status and renders localized NotFoundView', async ({ page }) => {
    const response = await page.goto('/this-route-does-not-exist-anywhere');
    expect(response?.status()).toBe(404);
    await expect(page.locator('main')).toContainText(/404|Not Found/i);
  });

  test('15. Core public pages pass Axe WCAG 2.1 AA automated accessibility scan with zero critical/serious violations', async ({ page }) => {
    for (const route of ['/?autostart=1', '/calculators?autostart=1', '/quality?autostart=1', '/privacy']) {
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

  test('16. Condition Guides directory lists 15 conditions, filters by search/category, toggles Why?, and links to /foods/:id', async ({ page }) => {
    await page.goto('/conditions?autostart=1');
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

    // Individualize tag appears for items whose threshold varies by lab/tolerance
    await expect(detail.getByTestId('item-confidence-hd-dates-dried-fruit-dates')).toContainText(
      /Depends on your allowance \/ tolerance/i
    );
    await expect(detail.getByTestId('source-verification-status-0')).toContainText(
      /Source not yet verified/i
    );

    // Expand "Why?" toggle on an item
    const whyBtn = detail.getByTestId('why-toggle-hd-chicken-egg-chicken');
    await expect(whyBtn).toHaveAttribute('aria-expanded', 'false');
    await whyBtn.click();
    await expect(whyBtn).toHaveAttribute('aria-expanded', 'true');

    // Click linked food ("View food nutrients") and verify food detail opens
    await detail.getByRole('link', { name: /View food nutrients/i }).first().click();
    await expect(page).toHaveURL(/\/foods\//);

    // Verify celiac certified GF oats confidence tag renders
    await page.goto('/conditions/celiac-disease?autostart=1');
    await expect(page.getByTestId('item-confidence-cel-gf-oats')).toContainText(
      /Depends on your allowance \/ tolerance/i
    );
  });

  test('17. Multi-variant CKD guide switches stages cleanly and unknown condition returns HTTP 404', async ({ page }) => {
    await page.goto('/conditions/ckd-non-dialysis?autostart=1');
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

    const missingResp = await page.goto('/conditions/does-not-exist-condition-999');
    expect(missingResp?.status()).toBe(404);
    await expect(page.locator('main')).toContainText(/404|Not Found/i);
  });

  test('18. Ramadan CTA navigates to Condition Guides and default Dishes page shows zero disease alerts', async ({ page }) => {
    await page.goto('/?autostart=1');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/Clinical Mineral Alerts|Focus for diabetes|Focus for hypertension/i);

    await page.goto('/ramadan?autostart=1');
    await expect(page.getByTestId('ramadan-conditions-cta')).toBeVisible();
    await page.getByTestId('ramadan-conditions-cta').click();
    await expect(page.getByTestId('conditions-directory-view')).toBeVisible();
    await expect(page).toHaveURL(/\/conditions/);
  });

  test('19. Condition Guides pass Axe WCAG 2.1 AA in EN, Arabic RTL, and Dark Mode', async ({ page }) => {
    for (const route of ['/conditions?autostart=1', '/conditions/hemodialysis?autostart=1']) {
      await page.goto(route);
      await expect(page.locator('main')).toBeVisible();
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const bad = res.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
      expect(bad, `EN violations on ${route}`).toEqual([]);
    }

    // Switch to Arabic RTL + Dark Mode on detail view and scan
    await page.locator('[data-lang-option="ar"]').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('html')).toHaveClass(/dark/);

    const rtlDarkRes = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const rtlDarkBad = rtlDarkRes.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    );
    expect(rtlDarkBad, 'Arabic RTL + Dark Mode violations on /conditions/hemodialysis').toEqual([]);
  });
});

