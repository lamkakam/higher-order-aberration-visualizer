import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMockWorkerClient } from '../../../test/workerMock';
import type { ConvolvedImageInput, ConvolvedImageResult } from '../../../workers/types';
import { ApplicationShell } from '../ApplicationShell';

const comaLabel = 'Coma (Vertical) Z(3,-1) coefficient';

function setViewport(widthPx: number) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: widthPx >= Number(/min-width:(\d+)/.exec(query)?.[1] ?? Number.POSITIVE_INFINITY),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    })
  });
}

function createComputeMock() {
  return vi.fn(async (input: ConvolvedImageInput): Promise<ConvolvedImageResult> => {
    const url = (name: string) =>
      `data:image/png;base64,${window.btoa(`${name}-${input.systemId ?? 'A'}`)}`;

    return {
      imageUrl: url('image'),
      psfImageUrl: url('psf'),
      wavefrontImageUrl: url('wavefront'),
      mtfImageUrl: url('mtf'),
      diagnostics: { status: 'ready', message: 'Mock worker ready' }
    };
  });
}

async function renderShell(
  mode: 'basic' | 'advanced',
  overrides: Parameters<typeof createMockWorkerClient>[0] = {}
) {
  window.history.pushState(undefined, '', `/en/${mode}`);
  const computeConvolvedImage = createComputeMock();
  render(
    <ApplicationShell
      workerClient={createMockWorkerClient({ computeConvolvedImage, ...overrides })}
    />
  );
  await waitFor(() => expect(computeConvolvedImage).toHaveBeenCalledTimes(1));

  return computeConvolvedImage;
}

async function startComparison(computeConvolvedImage: ReturnType<typeof createComputeMock>) {
  fireEvent.click(screen.getByRole('switch', { name: 'Compare two systems' }));
  await waitFor(() =>
    expect(computeConvolvedImage).toHaveBeenLastCalledWith(
      expect.objectContaining({ systemId: 'B' })
    )
  );
  await screen.findByAltText(/^System B: /);
  computeConvolvedImage.mockClear();
}

function commitText(textbox: HTMLElement, value: string) {
  fireEvent.change(textbox, { target: { value } });
  fireEvent.blur(textbox);
}

function getSystem(systemId: 'A' | 'B') {
  return within(screen.getByRole('group', { name: `System ${systemId}` }));
}

function getComaTextbox(systemId: 'A' | 'B') {
  return screen.getByRole('textbox', { name: `System ${systemId}: ${comaLabel}` });
}

beforeEach(() => {
  window.localStorage.setItem('hoaTermsOfUseAccepted', 'true');
  setViewport(1280);
});

afterEach(() => {
  window.history.pushState(undefined, '', '/');
  window.localStorage.clear();
  Reflect.deleteProperty(window, 'matchMedia');
  Object.defineProperty(document, 'modelContext', { configurable: true, value: undefined });
});

it('puts the spectral mode and comparison switch above the optical system config', async () => {
  await renderShell('advanced');

  const sharedSettings = screen.getByRole('region', { name: 'Shared settings' });
  const configHeader = screen.getByRole('button', { name: 'Optical System Config' });

  expect(within(sharedSettings).getByRole('button', { name: 'Monochromatic' })).toBeVisible();
  expect(
    within(sharedSettings).getByRole('switch', { name: 'Compare two systems' })
  ).not.toBeChecked();
  expect(screen.queryByRole('button', { name: 'Copy A to B' })).not.toBeInTheDocument();
  expect(
    sharedSettings.compareDocumentPosition(configHeader) & Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy();
  expect(screen.getAllByText('Spectral Mode')).toHaveLength(1);
});

it('compares two systems in basic mode, starting from a copy of A', async () => {
  const compute = await renderShell('basic');
  expect(screen.queryByText('Spectral Mode')).not.toBeInTheDocument();
  commitText(screen.getByRole('textbox', { name: 'Aperture Diameter (mm)' }), '4');
  await waitFor(() => expect(compute).toHaveBeenCalledTimes(2));

  await startComparison(compute);

  expect(screen.getByAltText(/^System A: Convolved/)).toBeInTheDocument();
  expect(screen.getByAltText(/^System B: Convolved/)).toBeInTheDocument();
  expect(getSystem('A').getByRole('textbox', { name: 'Aperture Diameter (mm)' })).toHaveValue('4');
  expect(getSystem('B').getByRole('textbox', { name: 'Aperture Diameter (mm)' })).toHaveValue('4');
  expect(screen.queryByRole('tab')).not.toBeInTheDocument();
});

it('shares the tags of each Zernike term and recalculates only the changed system', async () => {
  const compute = await renderShell('basic');
  await startComparison(compute);

  expect(screen.getAllByText('Z(3,-1)')).toHaveLength(1);
  commitText(getComaTextbox('B'), '0.25');

  await waitFor(() => expect(compute).toHaveBeenCalledTimes(1));
  const input = compute.mock.calls[0][0];
  expect(input.systemId).toBe('B');
  expect(input.zernikeCoefficientsByWavelength[0][1]['3,-1']).toBe(0.25);
  expect(getComaTextbox('A')).toHaveValue('0.000');
});

it('recalculates both systems when the target changes', async () => {
  const compute = await renderShell('basic');
  await startComparison(compute);

  fireEvent.change(screen.getByRole('combobox', { name: 'Target' }), {
    target: { value: 'siemensstar' }
  });

  await waitFor(() => expect(compute).toHaveBeenCalledTimes(2));
  expect(compute.mock.calls.map(([input]) => [input.systemId ?? 'A', input.targetId])).toEqual([
    ['A', 'siemensstar'],
    ['B', 'siemensstar']
  ]);
});

it('remembers B while comparison is off and can copy A to B again', async () => {
  const compute = await renderShell('basic');
  await startComparison(compute);
  commitText(getComaTextbox('B'), '0.25');
  await waitFor(() => expect(compute).toHaveBeenCalledTimes(1));

  fireEvent.click(screen.getByRole('switch', { name: 'Compare two systems' }));
  expect(screen.getByRole('textbox', { name: comaLabel })).toHaveValue('0.000');
  expect(screen.queryByAltText(/^System/)).not.toBeInTheDocument();

  await startComparison(compute);
  expect(getComaTextbox('B')).toHaveValue('0.250');

  commitText(getComaTextbox('A'), '0.1');
  fireEvent.click(screen.getByRole('button', { name: 'Copy A to B' }));
  expect(getComaTextbox('B')).toHaveValue('0.100');
});

it('resets each system separately', async () => {
  const compute = await renderShell('basic');
  await startComparison(compute);
  commitText(getComaTextbox('A'), '0.1');
  commitText(getComaTextbox('B'), '0.2');

  fireEvent.click(screen.getByRole('button', { name: 'System B: Reset aberrations' }));

  expect(getComaTextbox('A')).toHaveValue('0.100');
  expect(getComaTextbox('B')).toHaveValue('0.000');
});

it('keeps seeing separate for each system in advanced mode', async () => {
  const compute = await renderShell('advanced');
  await startComparison(compute);

  commitText(getSystem('B').getByRole('textbox', { name: 'FWHM Seeing (arcsecond)' }), '3');

  await waitFor(() => expect(compute).toHaveBeenCalledTimes(1));
  expect(compute).toHaveBeenCalledWith(
    expect.objectContaining({ systemId: 'B', fwhmSeeingArcsec: 3 })
  );
  expect(
    getSystem('A').getByRole('textbox', { name: 'FWHM Seeing (arcsecond)' })
  ).toHaveValue('0.00');
});

it('syncs wavelengths separately for each system', async () => {
  const compute = await renderShell('advanced');
  await startComparison(compute);
  fireEvent.click(screen.getByRole('button', { name: 'Polychromatic' }));
  fireEvent.click(screen.getByRole('switch', { name: 'System B: Sync wavelengths' }));
  commitText(getComaTextbox('A'), '0.1');
  commitText(getComaTextbox('B'), '0.2');

  fireEvent.click(screen.getByRole('tab', { name: '656 nm (Red)' }));

  expect(getComaTextbox('A')).toHaveValue('0.100');
  expect(getComaTextbox('B')).toHaveValue('0.000');
});

it('shows one result type at a time on shared scales in advanced mode', async () => {
  const user = userEvent.setup();
  const compute = await renderShell('advanced');
  await startComparison(compute);
  const sharedUrl = (name: string) => `data:image/png;base64,${window.btoa(name)}`;

  expect(screen.queryByAltText(/wavefront map/)).not.toBeInTheDocument();
  expect(screen.getAllByText('Approx. Strehl: 100.0%')).toHaveLength(1);
  expect(screen.getAllByText('100.0%')).toHaveLength(1);

  await user.click(screen.getByRole('tab', { name: 'Wavefront Map' }));

  for (const systemId of ['A', 'B']) {
    expect(
      await screen.findByAltText(`System ${systemId}: Rendered wavefront map`)
    ).toHaveAttribute('src', sharedUrl(`shared-wavefront-${systemId}`));
  }
  expect(screen.getAllByText('Legend Unit')).toHaveLength(1);
});

it('never shows a wavefront map on its own scale while the shared scale is pending', async () => {
  const user = userEvent.setup();
  const compute = await renderShell('advanced', {
    renderComparisonDiagnostics: () => new Promise(() => undefined)
  });
  await startComparison(compute);
  await user.click(screen.getByRole('tab', { name: 'Wavefront Map' }));

  expect(screen.getAllByText('Preparing image...')).toHaveLength(2);
});

it('shows an error when the shared scales cannot be rendered', async () => {
  const user = userEvent.setup();
  const compute = await renderShell('advanced', {
    renderComparisonDiagnostics: async () => {
      throw new Error('Shared render failed');
    }
  });
  await startComparison(compute);
  await user.click(screen.getByRole('tab', { name: 'Wavefront Map' }));

  expect(await screen.findAllByText('Shared render failed')).toHaveLength(2);
});

it('keeps the result of one system when the other fails', async () => {
  const compute = createComputeMock();
  const defaultCompute = compute.getMockImplementation() as typeof compute;
  compute.mockImplementation(async (input) => {
    if (input.systemId === 'B') {
      throw new Error('System B failed');
    }
    return defaultCompute(input);
  });
  window.history.pushState(undefined, '', '/en/advanced');
  render(
    <ApplicationShell workerClient={createMockWorkerClient({ computeConvolvedImage: compute })} />
  );
  await waitFor(() => expect(compute).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole('switch', { name: 'Compare two systems' }));

  expect(await screen.findByText('System B failed')).toBeInTheDocument();
  expect(screen.getByAltText(/^System A: Convolved/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: 'Wavefront Map' }));
  expect(screen.getByAltText('System A: Rendered wavefront map')).toBeInTheDocument();
});

it('gives point sources the field of view of the smaller aperture', async () => {
  const compute = await renderShell('basic');
  fireEvent.change(screen.getByRole('combobox', { name: 'Target' }), {
    target: { value: 'point_source' }
  });
  await waitFor(() => expect(compute).toHaveBeenCalledTimes(2));
  await startComparison(compute);

  commitText(getSystem('B').getByRole('textbox', { name: 'Aperture Diameter (mm)' }), '3');

  await waitFor(() => expect(compute).toHaveBeenCalledTimes(2));
  expect(compute.mock.calls[0][0]).toMatchObject({
    apertureDiameterMm: 6,
    samplingApertureDiameterMm: 3
  });
  expect(compute.mock.calls[1][0]).toMatchObject({ systemId: 'B', apertureDiameterMm: 3 });
  expect(compute.mock.calls[1][0]).not.toHaveProperty('samplingApertureDiameterMm');
});

it('enlarges the images of both systems together', async () => {
  const user = userEvent.setup();
  const compute = await renderShell('basic');
  await startComparison(compute);

  await user.click(
    screen.getByRole('button', { name: 'Open enlarged System B: Simulated Image image' })
  );

  const dialog = within(screen.getByRole('dialog', { name: 'Simulated Image enlarged image' }));
  expect(dialog.getByAltText(/^System A: /)).toBeInTheDocument();
  expect(dialog.getByAltText(/^System B: /)).toBeInTheDocument();
});

it('uses tabs for the optical system config on small screens', async () => {
  setViewport(390);
  const user = userEvent.setup();
  const compute = await renderShell('basic');
  await startComparison(compute);

  expect(screen.queryByRole('group', { name: 'System B' })).not.toBeInTheDocument();
  commitText(screen.getByRole('textbox', { name: 'Aperture Diameter (mm)' }), '5');
  await user.click(screen.getByRole('tab', { name: 'System B' }));
  expect(getSystem('B').getByRole('textbox', { name: 'Aperture Diameter (mm)' })).toHaveValue('6');
  expect(getComaTextbox('A')).toBeInTheDocument();
  expect(getComaTextbox('B')).toBeInTheDocument();
});

it('applies WebMCP updates only to system A', async () => {
  const registerTool = vi.fn(async (_tool: { execute: (input: unknown) => unknown }) => undefined);
  Object.defineProperty(document, 'modelContext', { configurable: true, value: { registerTool } });
  const compute = await renderShell('basic');
  await startComparison(compute);

  await act(async () => {
    await registerTool.mock.calls[0][0].execute({
      apertureDiameterMm: 5,
      coefficientUnit: 'wave',
      coefficients: { '3,-1': 0.3 }
    });
  });

  expect(getComaTextbox('A')).toHaveValue('0.300');
  expect(getComaTextbox('B')).toHaveValue('0.000');
});
