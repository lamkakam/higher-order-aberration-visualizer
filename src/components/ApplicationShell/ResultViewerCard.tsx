import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SupportedTargetId } from '../../types/domain';
import { ImageResultPreview, type ImageResultPreviewProps } from '../ImageResultPreview';
import { ComparedResultPanels, type ComparedResult } from './ComparedResultPanels';
import { ImageDescriptionsDialog } from './ImageDescriptionsDialog';
import { TargetSelect } from './TargetSelect';

export interface ResultPanel extends ImageResultPreviewProps {
  readonly id: string;
  readonly description: string;
  readonly supplementalDescription?: string;
  readonly bottomContent?: ReactNode;
}

export type ResultLayout = 'wide' | 'compact';

interface ResultViewerCardProps {
  readonly panels: readonly ResultPanel[];
  readonly layout: ResultLayout;
  readonly strehlContent: ReactNode;
  /** Result of system B, shown next to the other props' result of system A. */
  readonly comparison?: ComparedResult;
  readonly targetId: SupportedTargetId;
  readonly onTargetChange: (targetId: SupportedTargetId) => void;
}

export function ResultViewerCard({
  panels,
  layout,
  strehlContent,
  comparison,
  targetId,
  onTargetChange
}: ResultViewerCardProps) {
  const { t } = useTranslation();
  const [descriptionsOpen, setDescriptionsOpen] = useState(false);
  const [selectedPanelId, setSelectedPanelId] = useState(panels[0].id);
  const id = useId();
  const showTabs = (layout === 'compact' || comparison !== undefined) && panels.length > 1;
  const selectedPanel = panels.find((panel) => panel.id === selectedPanelId) ?? panels[0];

  return (
    <Card
      component="section"
      aria-label={t('results.viewer')}
      variant="outlined"
      sx={{ position: 'relative' }}
    >
      <CardContent
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: { xs: 1, sm: 1.5 },
          p: { xs: 1.5, sm: 2 },
          '&:last-child': { pb: { xs: 1.5, sm: 2 } }
        }}
      >
        <Box sx={{ alignItems: 'center', display: 'flex', gap: 1 }}>
          <Box
            sx={{
              alignItems: 'center',
              columnGap: 3,
              display: 'flex',
              flex: 1,
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              minWidth: 0,
              rowGap: 1
            }}
          >
            <TargetSelect targetId={targetId} onTargetChange={onTargetChange} />
            {layout === 'wide' && !comparison ? strehlContent : undefined}
          </Box>
          <IconButton
            aria-label={t('results.imageDescriptions')}
            edge="end"
            onClick={() => {
              setDescriptionsOpen(true);
            }}
          >
            <InfoOutlinedIcon />
          </IconButton>
        </Box>
        {showTabs ? (
          <Tabs
            aria-label={t('results.viewer')}
            value={selectedPanel.id}
            variant="fullWidth"
            onChange={(_, nextPanelId: string) => {
              setSelectedPanelId(nextPanelId);
            }}
            sx={{ minHeight: 40 }}
          >
            {panels.map((panel) => (
              <Tab
                key={panel.id}
                id={`${id}-tab-${panel.id}`}
                aria-controls={`${id}-tabpanel`}
                label={panel.title}
                value={panel.id}
                sx={{ flexBasis: 'auto', minHeight: 40, minWidth: 0, p: 1, textTransform: 'none' }}
              />
            ))}
          </Tabs>
        ) : undefined}
        {layout === 'wide' && panels.length > 1 && !comparison ? (
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: `repeat(${panels.length}, minmax(0, 1fr))`
            }}
          >
            {panels.map((panel) => (
              <Stack key={panel.id} spacing={1}>
                <Typography variant="subtitle2" component="h3">
                  {panel.title}
                </Typography>
                <ImageResultPreview {...panel} />
                {panel.bottomContent}
              </Stack>
            ))}
          </Box>
        ) : (
          <Stack
            key={selectedPanel.id}
            spacing={1}
            {...(showTabs
              ? {
                  role: 'tabpanel',
                  id: `${id}-tabpanel`,
                  'aria-labelledby': `${id}-tab-${selectedPanel.id}`
                }
              : {})}
          >
            {comparison ? (
              <ComparedResultPanels
                panelId={selectedPanel.id}
                results={{ A: { panels, strehlContent }, B: comparison }}
              />
            ) : (
              <ImageResultPreview {...selectedPanel} />
            )}
            {selectedPanel.bottomContent}
          </Stack>
        )}
        {layout === 'compact' && !comparison ? strehlContent : undefined}
      </CardContent>
      <ImageDescriptionsDialog
        open={descriptionsOpen}
        panels={panels}
        showStrehlDescription={Boolean(strehlContent)}
        onClose={() => {
          setDescriptionsOpen(false);
        }}
      />
    </Card>
  );
}
