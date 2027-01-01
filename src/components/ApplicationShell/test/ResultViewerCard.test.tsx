import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ResultViewerCard, type ResultLayout, type ResultPanel } from '../ResultViewerCard';

const imageUrl = 'data:image/png;base64,preview';
const commonPanelProps = { imageUrl, statusText: 'Ready', isLoading: false, error: undefined };
const simulatedImagePanel: ResultPanel = {
  ...commonPanelProps,
  id: 'simulated-image',
  title: 'Simulated Image',
  altText: 'Simulated alt',
  description: 'Simulated image description'
};
const psfPanel: ResultPanel = {
  ...commonPanelProps,
  id: 'psf',
  title: 'PSF',
  altText: 'PSF alt',
  description: 'PSF text',
  supplementalDescription: 'PSF supplemental note'
};
const diagnosticPanel: ResultPanel = {
  ...commonPanelProps,
  id: 'diagnostic',
  title: 'Wavefront Map',
  altText: 'Wavefront alt',
  description: 'Wavefront text',
  bottomContent: <div>Legend controls</div>
};
const allPanels = [simulatedImagePanel, psfPanel, diagnosticPanel];

function createCard(panels: readonly ResultPanel[], layout: ResultLayout) {
  return (
    <ResultViewerCard
      panels={panels}
      layout={layout}
      strehlContent={panels.length > 1 ? <div>Strehl summary</div> : undefined}
      targetId="logmar_chart"
      onTargetChange={vi.fn()}
    />
  );
}

it('shows a single image without tabs', () => {
  render(createCard([simulatedImagePanel], 'compact'));

  expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  expect(screen.getByAltText('Simulated alt')).toBeInTheDocument();
});

it('shows one selected image at a time on small screens', async () => {
  const user = userEvent.setup();
  render(createCard(allPanels, 'compact'));

  expect(screen.getByRole('tab', { name: 'Simulated Image' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  expect(screen.queryByAltText('PSF alt')).not.toBeInTheDocument();
  expect(screen.queryByText('Legend controls')).not.toBeInTheDocument();

  await user.click(screen.getByRole('tab', { name: 'PSF' }));
  const tabPanel = within(screen.getByRole('tabpanel', { name: 'PSF' }));
  expect(tabPanel.getByAltText('PSF alt')).toBeInTheDocument();
  expect(screen.queryByAltText('Simulated alt')).not.toBeInTheDocument();
  expect(screen.getByText('Strehl summary')).toBeInTheDocument();

  await user.click(screen.getByRole('tab', { name: 'Wavefront Map' }));
  expect(screen.getByText('Legend controls')).toBeInTheDocument();
});

it('falls back to the simulated image when the selected tab is removed', async () => {
  const user = userEvent.setup();
  const { rerender } = render(createCard(allPanels, 'compact'));

  await user.click(screen.getByRole('tab', { name: 'PSF' }));
  rerender(createCard([simulatedImagePanel, diagnosticPanel], 'compact'));

  expect(screen.queryByRole('tab', { name: 'PSF' })).not.toBeInTheDocument();
  expect(screen.getByRole('tab', { name: 'Simulated Image' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  expect(screen.getByAltText('Simulated alt')).toBeInTheDocument();
});

it('shows every image side by side with captions on large screens', () => {
  render(createCard(allPanels, 'wide'));

  expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  for (const { title, altText } of allPanels) {
    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByAltText(altText)).toBeInTheDocument();
  }
});

it('keeps descriptions in a dialog opened by the info button', async () => {
  const user = userEvent.setup();
  render(createCard(allPanels, 'compact'));

  expect(screen.queryByText('PSF text')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Image Descriptions' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Image Descriptions' }));
  expect(dialog.getByRole('group', { name: 'Simulated Image description' })).toHaveTextContent(
    'Simulated image description'
  );
  expect(dialog.getByRole('group', { name: 'PSF description' })).toHaveTextContent(
    'PSF supplemental note'
  );
  expect(dialog.getByText('Approximate Strehl Ratio')).toBeInTheDocument();
  expect(dialog.getByText(/does not include the effect of seeing/)).toBeInTheDocument();

  await user.click(dialog.getByRole('button', { name: 'Close' }));
  await vi.waitFor(() => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

it('omits the Strehl explanation when no Strehl ratio is shown', async () => {
  const user = userEvent.setup();
  render(createCard([simulatedImagePanel], 'compact'));

  await user.click(screen.getByRole('button', { name: 'Image Descriptions' }));

  expect(screen.queryByText('Approximate Strehl Ratio')).not.toBeInTheDocument();
});
