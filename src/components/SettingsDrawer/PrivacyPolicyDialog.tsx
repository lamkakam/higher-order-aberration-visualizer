import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { InfoDialog } from './InfoDialog';

const jsDelivrPrivacyHref = 'https://www.jsdelivr.com/terms/privacy-policy';
const gitHubPrivacyHref =
  'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement';
const cloudflarePrivacyHref = 'https://www.cloudflare.com/privacypolicy/';
const cloudflareAnalyticsHref = 'https://www.cloudflare.com/web-analytics/';

interface PrivacyPolicyDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

interface PolicySectionProps {
  readonly title: string;
  readonly body: string;
  readonly children?: ReactNode;
}

function PolicySection({ title, body, children }: PolicySectionProps) {
  return (
    <Stack spacing={1}>
      <Typography variant="subtitle1" component="h3">
        {title}
      </Typography>
      <Typography variant="body2">{body}</Typography>
      {children}
    </Stack>
  );
}

function PolicyList({ children }: { readonly children: ReactNode }) {
  return (
    <Stack component="ul" spacing={1} sx={{ listStyle: 'disc', m: 0, pl: 3 }}>
      {children}
    </Stack>
  );
}

function PolicyLink({ href, label }: { readonly href: string; readonly label: string }) {
  return (
    <Link
      href={href}
      target="_blank"
      rel="noreferrer"
      variant="body2"
      color="inherit"
      aria-label={label}
    >
      {label}
    </Link>
  );
}

export function PrivacyPolicyDialog({ open, onClose }: PrivacyPolicyDialogProps) {
  const { t } = useTranslation();

  return (
    <InfoDialog
      open={open}
      title={t('privacyPolicy.title')}
      closeLabel={t('privacyPolicy.close')}
      onClose={onClose}
    >
      <Typography variant="body2" color="text.secondary">
        {t('privacyPolicy.lastUpdated')}
      </Typography>
      <PolicySection title={t('privacyPolicy.local.title')} body={t('privacyPolicy.local.body')} />
      <PolicySection
        title={t('privacyPolicy.software.title')}
        body={t('privacyPolicy.software.body')}
      >
        <PolicyList>
          <Typography component="li" variant="body2">
            {t('privacyPolicy.software.pyodide')}
          </Typography>
          <Typography component="li" variant="body2">
            {t('privacyPolicy.software.prysm')}
          </Typography>
        </PolicyList>
      </PolicySection>
      <PolicySection title={t('privacyPolicy.cdn.title')} body={t('privacyPolicy.cdn.body')}>
        <PolicyList>
          <Typography component="li" variant="body2">
            {t('privacyPolicy.cdn.jsdelivr')}{' '}
            <PolicyLink href={jsDelivrPrivacyHref} label={t('privacyPolicy.cdn.jsdelivrLink')} />
          </Typography>
        </PolicyList>
      </PolicySection>
      <PolicySection
        title={t('privacyPolicy.hosting.title')}
        body={t('privacyPolicy.hosting.body')}
      >
        <PolicyList>
          <li>
            <PolicyLink href={gitHubPrivacyHref} label={t('privacyPolicy.hosting.githubLink')} />
          </li>
          <li>
            <PolicyLink
              href={cloudflarePrivacyHref}
              label={t('privacyPolicy.hosting.cloudflareLink')}
            />
          </li>
        </PolicyList>
      </PolicySection>
      <PolicySection
        title={t('privacyPolicy.analytics.title')}
        body={t('privacyPolicy.analytics.body')}
      >
        <PolicyList>
          <li>
            <PolicyLink
              href={cloudflareAnalyticsHref}
              label={t('privacyPolicy.analytics.cloudflareLink')}
            />
          </li>
        </PolicyList>
      </PolicySection>
      <PolicySection
        title={t('privacyPolicy.storage.title')}
        body={t('privacyPolicy.storage.body')}
      />
      <PolicySection
        title={t('privacyPolicy.changes.title')}
        body={t('privacyPolicy.changes.body')}
      />
    </InfoDialog>
  );
}
