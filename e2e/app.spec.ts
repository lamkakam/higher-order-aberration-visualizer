import { expect, type Page, test } from '@playwright/test';

const stickyTopTolerancePx = 2;

async function waitForWorkerInitialization(page: Page) {
  await expect(page.getByRole('status', { name: 'Worker initialization' })).toBeHidden({
    timeout: 60_000
  });
}

async function openAppAndAcceptTerms(page: Page) {
  await page.goto('/');
  const termsModal = page.getByRole('dialog', { name: 'Terms of Use' });

  await expect(termsModal).toBeVisible();
  await expect(termsModal.getByRole('link', { name: 'full terms' })).toHaveAttribute(
    'href',
    'https://redirect.github.com/lamkakam/higher-order-aberration-visualizer/blob/main/LICENSE'
  );
  await termsModal.getByRole('button', { name: 'Agree' }).click();
  await expect(termsModal).toBeHidden();
}

function getResultViewer(page: Page) {
  return page.getByRole('region', { name: 'Simulation Results' });
}

async function getResultViewerTop(page: Page) {
  const card = getResultViewer(page);
  await expect(card).toBeVisible();

  return card.evaluate((element) => element.getBoundingClientRect().top);
}

async function waitForPrimaryImageReady(page: Page) {
  await waitForWorkerInitialization(page);
  await expect(
    page.getByRole('button', { name: 'Open enlarged Simulated Image image' })
  ).toBeVisible({ timeout: 60_000 });
}

async function expectResultViewerIsTopmost(page: Page) {
  await waitForWorkerInitialization(page);
  const card = getResultViewer(page);
  await expect(card).toBeVisible();

  await expect(
    card.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const points = [
        { x: rect.left + rect.width / 2, y: rect.top + 16 },
        { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
        { x: rect.left + rect.width / 2, y: rect.bottom - 16 }
      ];

      return points.every(({ x, y }) => {
        const topElement = document.elementFromPoint(x, y);

        return topElement ? element.contains(topElement) : false;
      });
    })
  ).resolves.toBe(true);
}

async function expectPrimaryStickyGapIsMasked(page: Page) {
  await waitForPrimaryImageReady(page);
  await page.evaluate(() => window.scrollTo(0, 900));
  const card = getResultViewer(page);
  await expect(card).toBeVisible();

  await expect(
    card.evaluate((element) => {
      const stickyWrapper = element.parentElement;
      const rect = element.getBoundingClientRect();
      const topElement = document.elementFromPoint(rect.left + rect.width / 2, rect.top / 2);

      return Boolean(stickyWrapper && topElement === stickyWrapper);
    })
  ).resolves.toBe(true);
}

async function expectAdvancedStickyGapIsMasked(page: Page) {
  const card = getResultViewer(page);
  await expect(card).toBeVisible();

  await expect(
    card.evaluate((element) => {
      const stickyWrapper = element.parentElement;
      const rect = element.getBoundingClientRect();
      const topElement = document.elementFromPoint(rect.left + rect.width / 2, rect.top / 2);

      return Boolean(stickyWrapper && topElement === stickyWrapper);
    })
  ).resolves.toBe(true);
}

async function expectPrimaryCardSticks(page: Page) {
  await waitForPrimaryImageReady(page);
  await page.evaluate(() => window.scrollTo(0, 620));
  const stuckTop = await getResultViewerTop(page);

  await page.evaluate(() => window.scrollTo(0, 900));
  await expect(getResultViewer(page)).toBeVisible();
  const laterTop = await getResultViewerTop(page);

  expect(Math.abs(laterTop - stuckTop)).toBeLessThanOrEqual(stickyTopTolerancePx);
  await expectResultViewerIsTopmost(page);
}

async function enableAdvancedMode(page: Page) {
  await waitForWorkerInitialization(page);
  await page.getByRole('button', { name: 'Setting' }).click();
  await page.getByRole('button', { name: 'Advanced' }).click();
  await page.mouse.click(20, 20);
  await expect(page.getByText('Mode', { exact: true })).toBeHidden();
}

async function enableDarkMode(page: Page) {
  await page.getByRole('button', { name: 'Setting' }).click();
  await page.getByRole('button', { name: 'Dark' }).click();
  await page.mouse.click(20, 20);
  await expect(page.getByText('Mode', { exact: true })).toBeHidden();
}

async function expectNoHorizontalOverflow(page: Page) {
  await expect(
    page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  ).resolves.toBe(true);
}

async function expectResultViewerGuttersMatch(page: Page) {
  const card = getResultViewer(page);
  await expect(card).toBeVisible();

  const gutters = await card.evaluate((element) => {
    const rect = element.getBoundingClientRect();

    return {
      left: rect.left,
      right: window.innerWidth - rect.right
    };
  });

  expect(gutters.left).toBeGreaterThan(0);
  expect(gutters.right).toBeGreaterThan(0);
  expect(Math.abs(gutters.left - gutters.right)).toBeLessThanOrEqual(1);
}

test('app loads the simulator controls', async ({ page }) => {
  await openAppAndAcceptTerms(page);

  await expect(page.getByText('Higher-Order Aberration Simulator')).toBeVisible();

  await page.getByRole('button', { name: 'Setting' }).click();
  await expect(page.getByRole('combobox', { name: 'Language' })).toHaveValue('en');
  await expect(page.getByText('Mode')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Light' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'System' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Dark' })).toBeVisible();
  await expect(page.getByText('Display')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Basic' })).toBeVisible();
  await page.getByRole('button', { name: 'Advanced' }).click();
  await page.keyboard.press('Escape');

  await expect(page.getByRole('heading', { name: 'Optical System Config' })).toBeVisible();
  await expect(page.getByLabel('Aperture Diameter (mm)')).toHaveValue('6');
  await expect(getResultViewer(page).getByLabel('Target')).toContainText('Eye Chart (logMAR)');
  await expectOpticalConfigLabelIsLeftOfControl(page, 'Aperture Diameter (mm)');
  await expect(page.getByText('D/r₀ = 0.00')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'FWHM Seeing (arcsecond)' })).toHaveValue('0.00');
  await expect(page.getByRole('heading', { name: 'Optical Aberrations (Zernike)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reset aberrations' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Simulated Image' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'PSF' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Wavefront Map' })).toBeVisible();
});

async function expectOpticalConfigLabelIsLeftOfControl(page: Page, labelText: string) {
  const label = page.locator('label', { hasText: labelText });
  const control = page.getByLabel(labelText);
  await expect(label).toBeVisible();
  await expect(control).toBeVisible();

  const [labelBox, controlBox] = await Promise.all([label.boundingBox(), control.boundingBox()]);
  expect(labelBox).not.toBeNull();
  expect(controlBox).not.toBeNull();

  if (!labelBox || !controlBox) {
    return;
  }

  expect(labelBox.x + labelBox.width).toBeLessThan(controlBox.x);
  expect(Math.abs(labelBox.y - controlBox.y)).toBeLessThanOrEqual(12);
}

async function expectAdvancedConfigTextIsLeftOfControl(
  page: Page,
  text: string,
  control: ReturnType<Page['getByRole']>
) {
  const label = page.getByText(text, { exact: true });
  await expect(label).toBeVisible();
  await expect(control).toBeVisible();

  const [labelBox, controlBox] = await Promise.all([label.boundingBox(), control.boundingBox()]);
  expect(labelBox).not.toBeNull();
  expect(controlBox).not.toBeNull();

  if (!labelBox || !controlBox) {
    return;
  }

  expect(labelBox.x + labelBox.width).toBeLessThan(controlBox.x);
}

async function expectTextIsBelowText(page: Page, lowerText: string, upperText: string) {
  const lower = page.getByText(lowerText, { exact: true });
  const upper = page.getByText(upperText, { exact: true });
  await expect(lower).toBeVisible();
  await expect(upper).toBeVisible();

  const [lowerBox, upperBox] = await Promise.all([lower.boundingBox(), upper.boundingBox()]);
  expect(lowerBox).not.toBeNull();
  expect(upperBox).not.toBeNull();

  if (!lowerBox || !upperBox) {
    return;
  }

  expect(lowerBox.y).toBeGreaterThan(upperBox.y);
  expect(Math.abs(lowerBox.x - upperBox.x)).toBeLessThanOrEqual(2);
}

test('keeps the simulated image card sticky in basic mode on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await openAppAndAcceptTerms(page);

  await expectPrimaryCardSticks(page);
});

test('masks the gap above the sticky simulated image card on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await openAppAndAcceptTerms(page);

  await expectPrimaryStickyGapIsMasked(page);
});

test('keeps all advanced images sticky on desktop', async ({ page }) => {
  await openAppAndAcceptTerms(page);
  await enableAdvancedMode(page);
  await expectAdvancedConfigTextIsLeftOfControl(
    page,
    'Aperture Mask',
    page.getByRole('button', { name: 'Edit aperture mask' })
  );
  await expectAdvancedConfigTextIsLeftOfControl(
    page,
    'Circle, 0% obstruction',
    page.getByRole('button', { name: 'Edit aperture mask' })
  );
  await expectAdvancedConfigTextIsLeftOfControl(
    page,
    'Spectral Mode',
    page.getByRole('button', { name: 'Monochromatic' })
  );
  await expectTextIsBelowText(page, 'Circle, 0% obstruction', 'Aperture Mask');

  for (const heading of ['Simulated Image', 'PSF', 'Wavefront Map']) {
    await expect(getResultViewer(page).getByRole('heading', { name: heading })).toBeVisible();
  }
  await expectPrimaryCardSticks(page);
});

test('masks the advanced sticky card top gap on desktop', async ({ page }) => {
  await openAppAndAcceptTerms(page);
  await enableAdvancedMode(page);

  await page.evaluate(() => window.scrollTo(0, 620));
  await expectAdvancedStickyGapIsMasked(page);
});

test('keeps the simulated image card sticky in basic mode on small screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await openAppAndAcceptTerms(page);

  await expectPrimaryCardSticks(page);
});

test('keeps the header title and settings button on one row on small screens', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await openAppAndAcceptTerms(page);

  const header = page.getByRole('banner');
  const title = await header.getByText('Higher-Order Aberration Simulator').boundingBox();
  const button = await header.getByRole('button', { name: 'Settings' }).boundingBox();
  if (!title || !button) {
    throw new Error('Header title or settings button is not visible');
  }

  expect(title.x + title.width).toBeLessThanOrEqual(button.x);
  expect(title.y).toBeGreaterThanOrEqual(button.y);
  expect(title.y + title.height).toBeLessThanOrEqual(button.y + button.height);
  await expectNoHorizontalOverflow(page);
});

test('preserves card gutters without horizontal overflow on small dark screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await openAppAndAcceptTerms(page);
  await enableDarkMode(page);
  await waitForPrimaryImageReady(page);

  await page.evaluate(() => window.scrollTo(0, 620));
  await expect(getResultViewer(page)).toBeVisible();

  await expectNoHorizontalOverflow(page);
  await expectResultViewerGuttersMatch(page);
});

test('keeps 6th-order zernike slider labels and textboxes inside mobile cards', async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await openAppAndAcceptTerms(page);
  await waitForWorkerInitialization(page);

  const sixthOrderSummary = page.getByRole('button', { name: '6th Order' });
  await sixthOrderSummary.scrollIntoViewIfNeeded();

  const sixthOrderAccordion = sixthOrderSummary.locator(
    'xpath=ancestor::*[contains(@class, "MuiAccordion-root")]'
  );
  const zernikeTextbox = page.getByRole('textbox', {
    name: 'Secondary Quadrafoil (Oblique) Z(6,-4) coefficient'
  });
  const firstLabelChip = sixthOrderAccordion.getByText('Sec. Quadrafoil', { exact: true }).first();

  await expect(zernikeTextbox).toBeVisible();
  await expect(firstLabelChip).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const bounds = await zernikeTextbox.evaluate((input) => {
    const inputGroup = input.closest('.MuiBox-root');
    const accordion = input.closest('.MuiAccordion-root');
    const labelChip = inputGroup?.parentElement?.querySelector('.MuiChip-root');

    if (!inputGroup || !accordion || !labelChip) {
      throw new Error('Expected zernike textbox, accordion, and label chip to be rendered.');
    }

    const inputGroupRect = inputGroup.getBoundingClientRect();
    const accordionRect = accordion.getBoundingClientRect();
    const labelChipRect = labelChip.getBoundingClientRect();

    return {
      accordionLeft: accordionRect.left,
      accordionRight: accordionRect.right,
      inputGroupLeft: inputGroupRect.left,
      inputGroupRight: inputGroupRect.right,
      inputGroupTop: inputGroupRect.top,
      labelChipTop: labelChipRect.top
    };
  });

  expect(bounds.inputGroupLeft).toBeGreaterThanOrEqual(bounds.accordionLeft);
  expect(bounds.inputGroupRight).toBeLessThanOrEqual(bounds.accordionRight);
  expect(Math.abs(bounds.inputGroupTop - bounds.labelChipTop)).toBeLessThanOrEqual(2);
});

test('keeps the result viewer compact and sticky in advanced mode on small screens', async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await openAppAndAcceptTerms(page);
  await enableAdvancedMode(page);

  await expectPrimaryCardSticks(page);
  await expectNoHorizontalOverflow(page);

  for (const [tab, image] of [
    ['PSF', 'Rendered point spread function'],
    ['Wavefront Map', 'Rendered wavefront map']
  ]) {
    await getResultViewer(page).getByRole('tab', { name: tab }).click();
    await expect(page.getByRole('img', { name: image })).toBeVisible();
    const height = await getResultViewer(page).evaluate(
      (element) => element.getBoundingClientRect().height
    );
    expect(height).toBeLessThanOrEqual(385);
  }
});

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 360, height: 700 }
]) {
  test(`opens the privacy policy and about dialogs at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openAppAndAcceptTerms(page);
    await waitForWorkerInitialization(page);
    await page.getByRole('button', { name: 'Settings' }).click();

    for (const [name, lastText] of [
      ['Privacy Policy', 'This privacy policy is subject to change.'],
      ['About', 'THE SOFTWARE IS PROVIDED "AS IS"']
    ]) {
      await page.getByRole('button', { name }).click();
      const dialog = page.getByRole('dialog', { name });
      await dialog.getByText(lastText).scrollIntoViewIfNeeded();
      await expect(dialog.getByText(lastText)).toBeInViewport();
      await expect(
        dialog.evaluate((element) =>
          [element, ...element.querySelectorAll('*')].every(
            (child) => child.scrollWidth <= child.clientWidth || child.clientWidth === 0
          )
        )
      ).resolves.toBe(true);
      await dialog.getByRole('button', { name: 'Close' }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByRole('combobox', { name: 'Language' })).toBeVisible();
    }
  });
}

async function startComparison(page: Page) {
  await page.getByRole('switch', { name: 'Compare two systems' }).click();

  for (const systemId of ['A', 'B']) {
    await expect(
      page.getByRole('button', {
        name: `Open enlarged System ${systemId}: Simulated Image image`
      })
    ).toBeVisible({ timeout: 60_000 });
  }
}

test('compares two systems side by side in advanced mode on desktop', async ({ page }) => {
  await openAppAndAcceptTerms(page);
  await enableAdvancedMode(page);
  await waitForPrimaryImageReady(page);
  await startComparison(page);

  const simulatedImageB = page
    .getByRole('button', { name: 'Open enlarged System B: Simulated Image image' })
    .getByRole('img');
  const previousSrc = (await simulatedImageB.getAttribute('src')) ?? '';
  const systemB = page.getByRole('group', { name: 'System B', exact: true });
  await systemB.getByLabel('Aperture Diameter (mm)').fill('3');
  await systemB.getByLabel('Aperture Diameter (mm)').blur();
  // The previous images stay visible until the debounced simulation starts.
  await expect(simulatedImageB).not.toHaveAttribute('src', previousSrc, { timeout: 60_000 });
  await getResultViewer(page).getByRole('tab', { name: 'Wavefront Map' }).click();

  const images = ['A', 'B'].map((systemId) =>
    page.getByRole('img', { name: `System ${systemId}: Rendered wavefront map` })
  );
  for (const image of images) {
    await expect(image).toBeVisible({ timeout: 60_000 });
  }
  const boxes = await Promise.all(images.map((image) => image.boundingBox()));
  expect(boxes[0]?.y).toBe(boxes[1]?.y);
  expect(boxes[0]?.x).toBeLessThan(boxes[1]?.x ?? 0);
  await expectNoHorizontalOverflow(page);
});

test('compares two systems without horizontal overflow on small screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openAppAndAcceptTerms(page);
  await waitForPrimaryImageReady(page);
  await startComparison(page);

  await page.getByRole('tab', { name: 'System B' }).click();
  await expect(page.getByLabel('Aperture Diameter (mm)')).toHaveCount(1);
  await expect(page.getByText('Z(3,-1)', { exact: true })).toHaveCount(1);
  await expectNoHorizontalOverflow(page);
});

test('fits the compared Strehl chips on one row and the wavelength tabs on small screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openAppAndAcceptTerms(page);
  await enableAdvancedMode(page);
  await waitForPrimaryImageReady(page);
  await startComparison(page);
  await page.getByRole('button', { name: 'Polychromatic' }).click();

  const viewer = getResultViewer(page);
  const groups = viewer.getByRole('group', { name: 'Approx. Strehl:' });
  await expect(groups).toHaveCount(2);
  await expect(viewer.getByText('Approx. Strehl:')).toHaveCount(1);

  for (const width of [320, 360, 390, 599, 700]) {
    await page.setViewportSize({ width, height: 844 });
    const layouts = await groups.evaluateAll((elements) =>
      elements.map((element) => ({
        right: element.getBoundingClientRect().right,
        chips: Array.from(element.querySelectorAll('.MuiChip-root'), (chip) => {
          const { top, right } = chip.getBoundingClientRect();
          return { top, right };
        })
      }))
    );
    const chips = layouts.flatMap((layout) => layout.chips);

    expect(chips).toHaveLength(6);
    for (const { top } of chips) {
      expect(Math.abs(top - chips[0].top)).toBeLessThanOrEqual(1);
    }
    for (const layout of layouts) {
      expect(layout.chips[2].right).toBeLessThanOrEqual(layout.right + 0.5);
    }
    const blueTab = await page.getByRole('tab', { name: '486 nm (Blue)' }).boundingBox();
    expect((blueTab?.x ?? width) + (blueTab?.width ?? 0)).toBeLessThanOrEqual(width - 16);
  }
  await expectNoHorizontalOverflow(page);
});
