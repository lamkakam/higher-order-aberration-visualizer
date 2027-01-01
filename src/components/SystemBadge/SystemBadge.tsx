import Box from '@mui/material/Box';
import type { SystemId } from '../../types/domain';

export const systemColors = { A: 'primary', B: 'secondary' } as const;

interface SystemBadgeProps {
  readonly systemId: SystemId;
}

/** Decorative: name the system in visible text or an accessible label next to it. */
export function SystemBadge({ systemId }: SystemBadgeProps) {
  return (
    <Box
      aria-hidden
      component="span"
      sx={{
        alignItems: 'center',
        bgcolor: `${systemColors[systemId]}.main`,
        borderRadius: '50%',
        color: 'common.white',
        display: 'inline-flex',
        flexShrink: 0,
        fontSize: '0.8125rem',
        fontWeight: 700,
        height: 24,
        justifyContent: 'center',
        width: 24
      }}
    >
      {systemId}
    </Box>
  );
}
