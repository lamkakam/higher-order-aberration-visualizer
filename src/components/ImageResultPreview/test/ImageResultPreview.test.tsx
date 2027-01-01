import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ImageResultPreview } from '../ImageResultPreview';

const imageUrl = 'data:image/png;base64,preview';

describe('ImageResultPreview', () => {
  it('marks the preview as enlargeable with an icon', () => {
    render(
      <ImageResultPreview
        title="Simulated Image"
        altText="Convolved simulated target"
        imageUrl={imageUrl}
        statusText="Ready"
        isLoading={false}
        error={undefined}
      />
    );

    const button = screen.getByRole('button', { name: 'Open enlarged Simulated Image image' });
    expect(within(button).getByTestId('OpenInFullIcon')).toBeInTheDocument();
  });

  it('opens the enlarged image when the preview image is clicked', async () => {
    const user = userEvent.setup();
    render(
      <ImageResultPreview
        title="Simulated Image"
        altText="Convolved simulated target"
        imageUrl={imageUrl}
        statusText="Ready"
        isLoading={false}
        error={undefined}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Open enlarged Simulated Image image' }));

    expect(screen.getByRole('dialog', { name: 'Simulated Image enlarged image' })).toBeInTheDocument();
    expect(screen.getAllByAltText('Convolved simulated target')).toHaveLength(2);
  });

  it('removes the enlarged image when rerendered with an error', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <ImageResultPreview
        title="Simulated Image"
        altText="Convolved simulated target"
        imageUrl={imageUrl}
        statusText="Ready"
        isLoading={false}
        error={undefined}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Open enlarged Simulated Image image' }));
    rerender(
      <ImageResultPreview
        title="Simulated Image"
        altText="Convolved simulated target"
        imageUrl={imageUrl}
        statusText="Ready"
        isLoading={false}
        error="Simulation failed"
      />
    );

    expect(screen.queryByRole('dialog', { name: 'Simulated Image enlarged image' })).not.toBeInTheDocument();
    expect(screen.getByText('Simulation failed')).toBeInTheDocument();
  });

  it('removes the enlarged image when rerendered without an image', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <ImageResultPreview
        title="Simulated Image"
        altText="Convolved simulated target"
        imageUrl={imageUrl}
        statusText="Ready"
        isLoading={false}
        error={undefined}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Open enlarged Simulated Image image' }));
    rerender(
      <ImageResultPreview
        title="Simulated Image"
        altText="Convolved simulated target"
        imageUrl={undefined}
        statusText="Waiting for image"
        isLoading={false}
        error={undefined}
      />
    );

    expect(screen.queryByRole('dialog', { name: 'Simulated Image enlarged image' })).not.toBeInTheDocument();
    expect(screen.getByText('Waiting for image')).toBeInTheDocument();
  });

  it('does not reopen automatically when the same image becomes available again', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <ImageResultPreview
        title="Simulated Image"
        altText="Convolved simulated target"
        imageUrl={imageUrl}
        statusText="Ready"
        isLoading={false}
        error={undefined}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Open enlarged Simulated Image image' }));
    rerender(
      <ImageResultPreview
        title="Simulated Image"
        altText="Convolved simulated target"
        imageUrl={imageUrl}
        statusText="Ready"
        isLoading={false}
        error="Simulation failed"
      />
    );
    rerender(
      <ImageResultPreview
        title="Simulated Image"
        altText="Convolved simulated target"
        imageUrl={imageUrl}
        statusText="Ready"
        isLoading={false}
        error={undefined}
      />
    );

    expect(screen.queryByRole('dialog', { name: 'Simulated Image enlarged image' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open enlarged Simulated Image image' })).toBeInTheDocument();
  });

  it('hides an existing image and preview controls while loading', () => {
    render(
      <ImageResultPreview
        title="Simulated Image"
        altText="Convolved simulated target"
        imageUrl={imageUrl}
        statusText="Ready"
        isLoading
        error={undefined}
      />
    );

    expect(screen.getByText('Preparing image...')).toBeInTheDocument();
    expect(screen.queryByAltText('Convolved simulated target')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Open enlarged Simulated Image image' })
    ).not.toBeInTheDocument();
  });

  it('shows errors ahead of loading and existing images', () => {
    render(
      <ImageResultPreview
        title="Simulated Image"
        altText="Convolved simulated target"
        imageUrl={imageUrl}
        statusText="Ready"
        isLoading
        error="Simulation failed"
      />
    );

    expect(screen.getByText('Simulation failed')).toBeInTheDocument();
    expect(screen.queryByText('Preparing image...')).not.toBeInTheDocument();
    expect(screen.queryByAltText('Convolved simulated target')).not.toBeInTheDocument();
  });
});
