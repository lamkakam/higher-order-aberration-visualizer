import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { ResultPanel } from './ResultViewerCard';

interface ImageDescriptionsDialogProps {
  readonly open: boolean;
  readonly panels: readonly ResultPanel[];
  readonly showStrehlDescription: boolean;
  readonly onClose: () => void;
}

export function ImageDescriptionsDialog({
  open,
  panels,
  showStrehlDescription,
  onClose
}: ImageDescriptionsDialogProps) {
  const { t } = useTranslation();
  const titleId = useId();

  return (
    <Dialog fullWidth maxWidth="sm" open={open} onClose={onClose} aria-labelledby={titleId}>
      <DialogTitle id={titleId}>{t('results.imageDescriptions')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {panels.map((panel) => (
            <Stack
              key={panel.id}
              role="group"
              aria-label={t('results.descriptionGroup', { title: panel.title })}
              spacing={0.5}
            >
              <Typography variant="subtitle1" component="h3">
                {panel.title}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {panel.description}
              </Typography>
              {panel.supplementalDescription ? (
                <Typography variant="body2" color="text.secondary">
                  {panel.supplementalDescription}
                </Typography>
              ) : undefined}
            </Stack>
          ))}
          {showStrehlDescription ? (
            <Stack spacing={0.5}>
              <Typography variant="subtitle1" component="h3">
                {t('results.strehlTitle')}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t('results.strehlDescription')}
              </Typography>
            </Stack>
          ) : undefined}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('results.closeDescriptions')}</Button>
      </DialogActions>
    </Dialog>
  );
}
