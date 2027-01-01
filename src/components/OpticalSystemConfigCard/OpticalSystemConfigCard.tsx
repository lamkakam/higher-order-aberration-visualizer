import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  ApertureSettings,
  SpectralMode
} from '../../types/domain';
import type { ApertureMaskResult } from '../../workers/types';
import type { DisplayMode } from '../SettingsDrawer';
import { NumberField } from '../NumberField';
import { ApertureMaskModal } from './ApertureMaskModal';
import { formatApertureSummary } from './apertureMaskRules';
import { ControlRow } from './ControlRow';

interface OpticalSystemConfigCardProps {
  readonly apertureDiameterMm: number;
  readonly apertureSettings: ApertureSettings;
  readonly displayMode: DisplayMode;
  readonly seeingControls: ReactNode;
  readonly spectralMode: SpectralMode;
  readonly onApertureChange: (value: number) => void;
  readonly onApertureSettingsChange: (value: ApertureSettings) => void;
  readonly onRenderApertureMask: (value: ApertureSettings) => Promise<ApertureMaskResult>;
  readonly onSpectralModeChange: (value: SpectralMode) => void;
}

export function OpticalSystemConfigCard({
  apertureDiameterMm,
  apertureSettings,
  displayMode,
  seeingControls,
  spectralMode,
  onApertureChange,
  onApertureSettingsChange,
  onRenderApertureMask,
  onSpectralModeChange
}: OpticalSystemConfigCardProps) {
  const { t } = useTranslation();
  const apertureHasError = !Number.isFinite(apertureDiameterMm) || apertureDiameterMm < 0.5;
  const accordionId = useId();
  const [isApertureModalOpen, setIsApertureModalOpen] = useState(false);

  const apertureInputId = `${accordionId}-aperture-diameter`;

  const apertureDiameterControl = (
    <ControlRow label={t('opticalSystem.apertureDiameter')} htmlFor={apertureInputId}>
      <NumberField
        id={apertureInputId}
        autoComplete="off"
        label={t('opticalSystem.apertureDiameter')}
        labelMode="external"
        min={0.5}
        error={apertureHasError}
        value={apertureDiameterMm}
        onChange={onApertureChange}
      />
    </ControlRow>
  );

  if (displayMode === 'basic') {
    return (
      <Card variant="outlined">
        <CardContent sx={{ '&:last-child': { pb: 2 } }}>{apertureDiameterControl}</CardContent>
      </Card>
    );
  }

  return (
    <Accordion
      defaultExpanded
      disableGutters
      sx={{
        '&::before': {
          display: 'none'
        },
        '& .MuiAccordionDetails-root, & .MuiAccordionSummary-root': {
          bgcolor: 'background.paper'
        },
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        bgcolor: 'background.paper',
        boxShadow: 'none',
        overflow: 'hidden'
      }}
    >
      <AccordionSummary
        aria-controls={`${accordionId}-content`}
        expandIcon={<ExpandMoreIcon />}
        id={`${accordionId}-header`}
      >
        <Typography variant="h6" component="span">
          {t('opticalSystem.title')}
        </Typography>
      </AccordionSummary>
      <AccordionDetails id={`${accordionId}-content`} sx={{ pt: 0 }}>
        <Stack spacing={2}>
          {apertureDiameterControl}
          <Stack spacing={1}>
            <ControlRow
              labelContent={
                <Stack spacing={0.5}>
                  <Typography variant="subtitle2" component="p">
                    {t('opticalSystem.apertureMask')}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {formatApertureSummary(apertureSettings, t)}
                  </Typography>
                </Stack>
              }
            >
              <Button
                aria-label={t('opticalSystem.editApertureMask')}
                fullWidth
                variant="outlined"
                onClick={() => {
                  setIsApertureModalOpen(true);
                }}
              >
                {t('opticalSystem.edit')}
              </Button>
            </ControlRow>
            <ControlRow
              labelContent={
                <Typography id="spectral-mode-toggle-label" variant="subtitle2" component="p">
                  {t('opticalSystem.spectralMode')}
                </Typography>
              }
            >
              <ToggleButtonGroup
                aria-labelledby="spectral-mode-toggle-label"
                color="primary"
                exclusive
                fullWidth
                size="small"
                value={spectralMode}
                onChange={(_, nextMode: SpectralMode | undefined) => {
                  if (nextMode) {
                    onSpectralModeChange(nextMode);
                  }
                }}
              >
                <ToggleButton aria-label={t('opticalSystem.monochromatic')} value="monochromatic">
                  {t('opticalSystem.monochromatic')}
                </ToggleButton>
                <ToggleButton aria-label={t('opticalSystem.polychromatic')} value="polychromatic">
                  {t('opticalSystem.polychromatic')}
                </ToggleButton>
              </ToggleButtonGroup>
            </ControlRow>
            {seeingControls}
          </Stack>
        </Stack>
      </AccordionDetails>
      <ApertureMaskModal
        open={isApertureModalOpen}
        apertureSettings={apertureSettings}
        onCancel={() => {
          setIsApertureModalOpen(false);
        }}
        onConfirm={(nextSettings) => {
          onApertureSettingsChange(nextSettings);
          setIsApertureModalOpen(false);
        }}
        onRenderApertureMask={onRenderApertureMask}
      />
    </Accordion>
  );
}
