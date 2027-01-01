import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  ApertureSettings,
  SystemId
} from '../../types/domain';
import type { ApertureMaskResult } from '../../workers/types';
import type { DisplayMode } from '../SettingsDrawer';
import { NumberField } from '../NumberField';
import { SystemBadge } from '../SystemBadge';
import { ApertureMaskModal } from './ApertureMaskModal';
import { formatApertureSummary } from './apertureMaskRules';
import { ControlRow } from './ControlRow';

interface OpticalSystemConfigCardProps {
  readonly apertureDiameterMm: number;
  readonly apertureSettings: ApertureSettings;
  readonly displayMode: DisplayMode;
  readonly seeingControls: ReactNode;
  /** Names the card after a system when both compared systems are visible. */
  readonly systemId?: SystemId;
  /** Switches between the compared systems when only one of them is visible. */
  readonly systemTabs?: ReactNode;
  readonly onApertureChange: (value: number) => void;
  readonly onApertureSettingsChange: (value: ApertureSettings) => void;
  readonly onRenderApertureMask: (value: ApertureSettings) => Promise<ApertureMaskResult>;
}

export function OpticalSystemConfigCard({
  apertureDiameterMm,
  apertureSettings,
  displayMode,
  seeingControls,
  systemId,
  systemTabs,
  onApertureChange,
  onApertureSettingsChange,
  onRenderApertureMask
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
        <CardContent sx={{ '&:last-child': { pb: 2 } }}>
          <Stack spacing={2}>
            {systemId ? (
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <SystemBadge systemId={systemId} />
                <Typography variant="h6" component="h2">
                  {t('comparison.system', { system: systemId })}
                </Typography>
              </Stack>
            ) : undefined}
            {systemTabs}
            {apertureDiameterControl}
          </Stack>
        </CardContent>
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
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          {systemId ? <SystemBadge systemId={systemId} /> : undefined}
          <Typography variant="h6" component="span">
            {systemId
              ? t('comparison.label', { system: systemId, label: t('opticalSystem.title') })
              : t('opticalSystem.title')}
          </Typography>
        </Stack>
      </AccordionSummary>
      <AccordionDetails id={`${accordionId}-content`} sx={{ pt: 0 }}>
        <Stack spacing={2}>
          {systemTabs}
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
