import Box from '@mui/material/Box';
import NativeSelect from '@mui/material/NativeSelect';
import { useTranslation } from 'react-i18next';
import type { SupportedTargetId } from '../../types/domain';
import { targetOptions } from '../lib/simulationConfig';

interface TargetSelectProps {
  readonly targetId: SupportedTargetId;
  readonly onTargetChange: (targetId: SupportedTargetId) => void;
}

export function TargetSelect({ targetId, onTargetChange }: TargetSelectProps) {
  const { t } = useTranslation();

  return (
    <Box
      sx={{
        alignItems: 'center',
        display: 'flex',
        flex: { xs: '1 1 100%', sm: '1 1 18rem' },
        gap: 1.5,
        maxWidth: { sm: '28rem' },
        minWidth: 0
      }}
    >
      <Box
        component="label"
        htmlFor="target-select"
        sx={{
          color: 'text.secondary',
          display: { xs: 'none', sm: 'block' },
          fontSize: '0.875rem',
          fontWeight: 500
        }}
      >
        {t('opticalSystem.target')}
      </Box>
      <NativeSelect
        fullWidth
        value={targetId}
        onChange={(event) => {
          onTargetChange(event.target.value as SupportedTargetId);
        }}
        inputProps={{
          id: 'target-select',
          'aria-label': t('opticalSystem.target')
        }}
      >
        {targetOptions.map((target) => (
          <option key={target.id} value={target.id}>
            {t(`targets.${target.id}.label`)}
          </option>
        ))}
      </NativeSelect>
    </Box>
  );
}
