import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { useTranslation } from 'react-i18next';

interface AppHeaderProps {
  readonly onOpenSettings: () => void;
}

export function AppHeader({ onOpenSettings }: AppHeaderProps) {
  const { t } = useTranslation();

  return (
    <AppBar position="static" color="default" elevation={0}>
      <Toolbar sx={{ gap: { xs: 1, sm: 2 }, justifyContent: 'space-between' }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography
            component="p"
            variant="h6"
            sx={{ fontSize: 'clamp(0.8125rem, 3.8vw, 1.25rem)', lineHeight: 1.3 }}
          >
            {t('app.name')}
          </Typography>
        </Box>
        <Box sx={{ alignItems: 'center', display: 'flex', flexShrink: 0, gap: 1.5 }}>
          <Button aria-label={t('settings.open')} variant="contained" onClick={onOpenSettings}>
            {t('settings.open')}
          </Button>
        </Box>
      </Toolbar>
    </AppBar>
  );
}
