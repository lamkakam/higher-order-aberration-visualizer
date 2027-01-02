import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useTranslation } from 'react-i18next';
import licenseText from '../../../LICENSE?raw';
import { version } from '../../../package.json';
import { InfoDialog } from './InfoDialog';

// Joins hard-wrapped lines so each paragraph wraps to the dialog width.
const licenseParagraphs = licenseText.trim().replace(/(?<!\n)\n(?!\n)/g, ' ');

interface AboutDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function AboutDialog({ open, onClose }: AboutDialogProps) {
  const { t } = useTranslation();
  const licenseNote = t('about.licenseNote');

  return (
    <InfoDialog
      open={open}
      title={t('about.title')}
      closeLabel={t('about.close')}
      onClose={onClose}
    >
      <Stack>
        <Typography variant="subtitle1" component="h3">
          {t('app.name')}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {t('about.version', { version })}
        </Typography>
      </Stack>
      <Typography variant="body2">{t('about.description')}</Typography>
      <Typography variant="body2">{t('about.disclaimer')}</Typography>
      <Stack spacing={1}>
        <Typography variant="subtitle1" component="h3">
          {t('about.licenseTitle')}
        </Typography>
        {licenseNote ? <Typography variant="body2">{licenseNote}</Typography> : undefined}
        <Typography
          variant="body2"
          color="text.secondary"
          lang="en"
          sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}
        >
          {licenseParagraphs}
        </Typography>
      </Stack>
    </InfoDialog>
  );
}
