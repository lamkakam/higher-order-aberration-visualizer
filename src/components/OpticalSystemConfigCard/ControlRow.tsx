import Box from '@mui/material/Box';
import type { ReactNode } from 'react';

interface ControlRowProps {
  readonly htmlFor?: string;
  readonly label?: string;
  readonly labelContent?: ReactNode;
  readonly children: ReactNode;
}

export function ControlRow({ htmlFor, label, labelContent, children }: ControlRowProps) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: '1fr',
          sm: 'minmax(9rem, 0.75fr) minmax(0, 1.25fr)'
        },
        alignItems: 'center',
        columnGap: 1.5,
        rowGap: 0.75
      }}
    >
      {htmlFor ? (
        <Box component="label" htmlFor={htmlFor} sx={controlRowLabelSx}>
          {label}
        </Box>
      ) : (
        <Box sx={controlRowLabelSx}>{labelContent}</Box>
      )}
      {children}
    </Box>
  );
}

const controlRowLabelSx = {
  color: 'text.secondary',
  fontSize: '0.875rem',
  fontWeight: 500,
  lineHeight: 1.4
};
