import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { SpectralMode } from '../../types/domain';
import type { DisplayMode } from '../SettingsDrawer';

interface SharedSettingsCardProps {
  readonly displayMode: DisplayMode;
  readonly isComparing: boolean;
  readonly spectralMode: SpectralMode;
  readonly onCopySystem: () => void;
  readonly onIsComparingChange: (isComparing: boolean) => void;
  readonly onSpectralModeChange: (value: SpectralMode) => void;
}

export function SharedSettingsCard({
  displayMode,
  isComparing,
  spectralMode,
  onCopySystem,
  onIsComparingChange,
  onSpectralModeChange
}: SharedSettingsCardProps) {
  const { t } = useTranslation();
  const spectralModeLabelId = useId();

  return (
    <Card
      component="section"
      aria-label={t('comparison.sharedSettings')}
      variant="outlined"
      sx={{
        alignItems: 'center',
        columnGap: 3,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        px: 2,
        py: 1,
        rowGap: 1
      }}
    >
      {displayMode === 'advanced' ? (
        <Box
          sx={{
            alignItems: 'center',
            columnGap: 2,
            display: 'flex',
            flexWrap: 'wrap',
            rowGap: 0.75,
            width: { xs: '100%', sm: 'auto' }
          }}
        >
          <Typography
            id={spectralModeLabelId}
            variant="subtitle2"
            component="p"
            color="text.secondary"
          >
            {t('opticalSystem.spectralMode')}
          </Typography>
          <ToggleButtonGroup
            aria-labelledby={spectralModeLabelId}
            color="primary"
            exclusive
            size="small"
            value={spectralMode}
            onChange={(_, nextMode: SpectralMode | undefined) => {
              if (nextMode) {
                onSpectralModeChange(nextMode);
              }
            }}
            sx={{ '& > *': { flex: 1 }, width: { xs: '100%', sm: 'auto' } }}
          >
            <ToggleButton aria-label={t('opticalSystem.monochromatic')} value="monochromatic">
              {t('opticalSystem.monochromatic')}
            </ToggleButton>
            <ToggleButton aria-label={t('opticalSystem.polychromatic')} value="polychromatic">
              {t('opticalSystem.polychromatic')}
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>
      ) : undefined}
      <Box
        sx={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: 1, minHeight: 40, ml: { sm: 'auto' } }}
      >
        <FormControlLabel
          control={
            <Switch
              checked={isComparing}
              onChange={(_, checked) => {
                onIsComparingChange(checked);
              }}
            />
          }
          label={t('comparison.toggle')}
        />
        {isComparing ? (
          <Button aria-label={t('comparison.copy')} variant="outlined" onClick={onCopySystem}>
            {t('comparison.copy')}
          </Button>
        ) : undefined}
      </Box>
    </Card>
  );
}
