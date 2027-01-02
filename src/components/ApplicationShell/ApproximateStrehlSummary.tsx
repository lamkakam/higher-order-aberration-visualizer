import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useTranslation } from 'react-i18next';
import {
  approximateStrehlRatio,
  formatApproximateStrehlRatio
} from '../lib/simulationConfig';
import type {
  SpectralWavelength,
  ZernikeCoefficientsByWavelength
} from './lib/defaults';

const channelLabels: Record<SpectralWavelength, string> = { 550: 'G', 656: 'R', 486: 'B' };

interface ApproximateStrehlSummaryProps {
  readonly isPolychromatic: boolean;
  readonly showLabel: boolean;
  readonly simulationWavelengths: readonly SpectralWavelength[];
  readonly zernikeCoefficientsByWavelength: ZernikeCoefficientsByWavelength;
}

export function ApproximateStrehlSummary({
  isPolychromatic,
  showLabel,
  simulationWavelengths,
  zernikeCoefficientsByWavelength
}: ApproximateStrehlSummaryProps) {
  const { t } = useTranslation();

  const formatPercentage = (wavelength: SpectralWavelength) =>
    `${(approximateStrehlRatio(zernikeCoefficientsByWavelength[wavelength]) * 100).toFixed(1)}%`;

  return (
    <Stack
      role="group"
      aria-label={t('aberrations.approxStrehl')}
      direction="row"
      useFlexGap
      sx={{ alignItems: 'center', columnGap: 1, flexWrap: 'wrap', minWidth: 0, rowGap: 0.5 }}
    >
      {isPolychromatic ? (
        <>
          {showLabel ? (
            <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
              {t('aberrations.approxStrehl')}
            </Typography>
          ) : undefined}
          {/* Chips never wrap: they shrink with the width of a compared system's column. */}
          <Stack direction="row" sx={{ fontSize: 'min(13px, 6cqi)', gap: '0.2em' }}>
            {simulationWavelengths.map((wavelength) => (
              <Chip
                key={wavelength}
                size="small"
                label={`${channelLabels[wavelength]}: ${formatPercentage(wavelength)}`}
                sx={{
                  flexShrink: 0,
                  fontSize: 'inherit',
                  height: '1.8em',
                  '& .MuiChip-label': { px: '0.2em' }
                }}
              />
            ))}
          </Stack>
        </>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {showLabel
            ? formatApproximateStrehlRatio(zernikeCoefficientsByWavelength[550], t)
            : formatPercentage(550)}
        </Typography>
      )}
    </Stack>
  );
}
