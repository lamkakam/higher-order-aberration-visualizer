import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import { useTranslation } from 'react-i18next';
import { AberrationSlidersCard } from '../AberrationSlidersCard';
import type { SimulatedSystem } from './hooks/useSimulationState';
import { spectralWavelengths, type SpectralWavelength } from './lib/defaults';

interface AberrationControlsPanelProps {
  readonly isPolychromatic: boolean;
  readonly selectedWavelength: SpectralWavelength;
  readonly systems: readonly SimulatedSystem[];
  readonly onSelectedWavelengthChange: (wavelength: SpectralWavelength) => void;
}

export function AberrationControlsPanel({
  isPolychromatic,
  selectedWavelength,
  systems,
  onSelectedWavelengthChange
}: AberrationControlsPanelProps) {
  const { t } = useTranslation();
  const wavelengthNm = isPolychromatic ? selectedWavelength : 550;
  const slidersCard = (
    <AberrationSlidersCard
      wavelengthNm={wavelengthNm}
      showWavelengthSyncControls={isPolychromatic}
      systems={systems.map(
        ({
          id,
          state,
          resetAllZernikeCoefficients,
          resetZernikeCoefficients,
          update,
          updateZernikeCoefficient
        }) => ({
          id,
          values: state.zernikeCoefficientsByWavelength[wavelengthNm],
          syncWavelengthCoefficients: state.syncWavelengthCoefficients,
          onValueChange: (key, value) => {
            updateZernikeCoefficient(wavelengthNm, key, value);
          },
          onReset: () => {
            resetZernikeCoefficients(wavelengthNm);
          },
          onResetAllWavelengths: resetAllZernikeCoefficients,
          onSyncWavelengthCoefficientsChange: (syncWavelengthCoefficients) => {
            update({ syncWavelengthCoefficients });
          }
        })
      )}
    />
  );

  if (!isPolychromatic) {
    return slidersCard;
  }

  return (
    <Stack spacing={2}>
      <Tabs
        aria-label={t('opticalSystem.polychromaticWavelength')}
        value={selectedWavelength}
        onChange={(_, nextWavelength: SpectralWavelength) => {
          onSelectedWavelengthChange(nextWavelength);
        }}
      >
        {spectralWavelengths.map((wavelength) => (
          <Tab
            key={wavelength}
            label={t(`opticalSystem.wavelengthTab.${wavelength}`)}
            value={wavelength}
            sx={{ flexShrink: 1, minWidth: 0, px: { xs: 0.5, sm: 2 }, textTransform: 'none' }}
          />
        ))}
      </Tabs>
      {slidersCard}
    </Stack>
  );
}
