import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { SystemId } from '../../types/domain';
import { getPreviewImageUrl, ImageResultPreview } from '../ImageResultPreview';
import { SystemBadge } from '../SystemBadge';
import type { ResultPanel } from './ResultViewerCard';

export interface ComparedResult {
  readonly panels: readonly ResultPanel[];
  readonly strehlContent: ReactNode;
}

interface ComparedResultPanelsProps {
  readonly panelId: string;
  readonly results: Readonly<Record<SystemId, ComparedResult>>;
}

export function ComparedResultPanels({ panelId, results }: ComparedResultPanelsProps) {
  const { t } = useTranslation();
  const entries = (['A', 'B'] as const).flatMap((systemId) => {
    const { panels, strehlContent } = results[systemId];
    const panel = panels.find(({ id }) => id === panelId);

    return panel
      ? [
          {
            altText: t('comparison.label', { system: systemId, label: panel.altText }),
            caption: t('comparison.system', { system: systemId }),
            imageUrl: getPreviewImageUrl(panel),
            panel,
            strehlContent,
            systemId
          }
        ]
      : [];
  });
  const enlargedImages = entries.flatMap(({ altText, caption, imageUrl }) =>
    imageUrl ? [{ altText, caption, imageUrl }] : []
  );

  return (
    <Box
      sx={{
        display: 'grid',
        gap: { xs: 1, sm: 3 },
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))'
      }}
    >
      {entries.map(({ altText, caption, panel, strehlContent, systemId }) => (
        <Stack key={systemId} spacing={1} useFlexGap>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <SystemBadge systemId={systemId} />
            <Typography variant="subtitle2" component="h3">
              {caption}
            </Typography>
          </Stack>
          <ImageResultPreview
            {...panel}
            altText={altText}
            title={t('comparison.label', { system: systemId, label: panel.title })}
            enlargedGroup={{ title: panel.title, images: enlargedImages }}
          />
          {strehlContent ? (
            // Bottom-aligned because only system A has the label; the container sizes the chips.
            <Box sx={{ containerType: 'inline-size', mt: 'auto' }}>{strehlContent}</Box>
          ) : undefined}
        </Stack>
      ))}
    </Box>
  );
}
