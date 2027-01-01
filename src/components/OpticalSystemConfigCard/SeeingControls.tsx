import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { SeeingExposure } from '../../types/domain';
import { CommitSlider } from '../CommitSlider';
import { calculateDOverR0FromFwhmSeeing } from '../lib/simulationConfig';
import { ControlRow } from './ControlRow';

interface SeeingControlsProps {
  readonly apertureDiameterMm: number;
  readonly fwhmSeeingArcsec: number;
  readonly seeingExposure: SeeingExposure;
  readonly selectedDisplayWavelengthNm: number;
  readonly onFwhmSeeingArcsecChange: (value: number) => void;
  readonly onNewSnapshot: () => void;
  readonly onSeeingExposureChange: (value: SeeingExposure) => void;
}

export function SeeingControls({
  apertureDiameterMm,
  fwhmSeeingArcsec,
  seeingExposure,
  selectedDisplayWavelengthNm,
  onFwhmSeeingArcsecChange,
  onNewSnapshot,
  onSeeingExposureChange
}: SeeingControlsProps) {
  const { t } = useTranslation();
  const exposureLabelId = useId();
  const dOverR0 = calculateDOverR0FromFwhmSeeing({
    apertureDiameterMm,
    fwhmSeeingArcsec,
    wavelengthNm: selectedDisplayWavelengthNm
  });

  return (
    <>
      <ControlRow
        labelContent={
          <Stack spacing={0.5}>
            <Typography variant="subtitle2" component="p">
              {t('opticalSystem.fwhmSeeingArcsec')}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t('opticalSystem.dOverR0', { value: dOverR0.toFixed(2) })}
            </Typography>
          </Stack>
        }
      >
        <CommitSlider
          ariaLabel={t('opticalSystem.fwhmSeeingArcsec')}
          label=""
          min={0}
          max={5}
          step={0.01}
          value={fwhmSeeingArcsec}
          input={{
            formatValue: (value) => value.toFixed(2),
            parseDraft: Number,
            isDraftAllowed: (draft) => /^\d*(?:\.\d{0,2})?$/.test(draft),
            isValidDraft: (_draft, parsedValue) =>
              Number.isFinite(parsedValue) && parsedValue >= 0 && parsedValue <= 5,
            inputMode: 'decimal',
            inputMin: 0,
            inputMax: 5,
            inputStep: 0.01
          }}
          roundValue={(value) => Math.round(value * 100) / 100}
          onCommit={onFwhmSeeingArcsecChange}
        />
      </ControlRow>
      <ControlRow
        labelContent={
          <Typography id={exposureLabelId} variant="subtitle2" component="p">
            {t('opticalSystem.seeingExposure')}
          </Typography>
        }
      >
        <Stack spacing={1}>
          <ToggleButtonGroup
            aria-labelledby={exposureLabelId}
            color="primary"
            exclusive
            fullWidth
            size="small"
            value={seeingExposure}
            onChange={(_, nextExposure: SeeingExposure | undefined) => {
              if (nextExposure) {
                onSeeingExposureChange(nextExposure);
              }
            }}
          >
            <ToggleButton aria-label={t('opticalSystem.longExposure')} value="long">
              {t('opticalSystem.longExposure')}
            </ToggleButton>
            <ToggleButton aria-label={t('opticalSystem.shortExposure')} value="short">
              {t('opticalSystem.shortExposure')}
            </ToggleButton>
          </ToggleButtonGroup>
          {seeingExposure === 'short' ? (
            <Button
              aria-label={t('opticalSystem.newSeeingSnapshot')}
              disabled={fwhmSeeingArcsec === 0}
              variant="outlined"
              onClick={onNewSnapshot}
            >
              {t('opticalSystem.newSeeingSnapshot')}
            </Button>
          ) : undefined}
        </Stack>
      </ControlRow>
    </>
  );
}
