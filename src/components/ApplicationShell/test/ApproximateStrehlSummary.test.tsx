import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createDefaultZernikeCoefficientsByWavelength } from '../lib/defaults';
import { ApproximateStrehlSummary } from '../ApproximateStrehlSummary';

it('renders the monochromatic Strehl summary', () => {
  render(
    <ApproximateStrehlSummary
      isPolychromatic={false}
      showLabel
      simulationWavelengths={[550]}
      zernikeCoefficientsByWavelength={createDefaultZernikeCoefficientsByWavelength()}
    />
  );

  expect(screen.getByText('Approx. Strehl: 100.0%')).toBeInTheDocument();
});

it('renders a Strehl value for each polychromatic wavelength', () => {
  render(
    <ApproximateStrehlSummary
      isPolychromatic
      showLabel
      simulationWavelengths={[550, 656, 486]}
      zernikeCoefficientsByWavelength={createDefaultZernikeCoefficientsByWavelength()}
    />
  );

  expect(screen.getByText('Approx. Strehl:')).toBeInTheDocument();
  expect(screen.getByText('G: 100.0%')).toBeInTheDocument();
  expect(screen.getByText('R: 100.0%')).toBeInTheDocument();
  expect(screen.getByText('B: 100.0%')).toBeInTheDocument();
});

it.each([
  { isPolychromatic: false, value: '100.0%' },
  { isPolychromatic: true, value: 'G: 100.0%' }
])('renders only values without the label (polychromatic: $isPolychromatic)', (testCase) => {
  render(
    <ApproximateStrehlSummary
      isPolychromatic={testCase.isPolychromatic}
      showLabel={false}
      simulationWavelengths={testCase.isPolychromatic ? [550, 656, 486] : [550]}
      zernikeCoefficientsByWavelength={createDefaultZernikeCoefficientsByWavelength()}
    />
  );

  expect(screen.getByText(testCase.value)).toBeInTheDocument();
  expect(screen.queryByText(/Approx\. Strehl/)).not.toBeInTheDocument();
});
