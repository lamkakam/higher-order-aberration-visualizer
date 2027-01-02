import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import licenseText from '../../../../LICENSE?raw';
import { version } from '../../../../package.json';
import en from '../../../../public/locales/en/translation.json';
import zhHans from '../../../../public/locales/zh-Hans/translation.json';
import zhHant from '../../../../public/locales/zh-Hant/translation.json';
import i18n from '../../../i18n';
import { SettingsDrawer } from '../SettingsDrawer';

const onClose = vi.fn();

function renderDrawer() {
  render(
    <SettingsDrawer
      open
      selectedLanguage="en"
      mode="system"
      displayMode="basic"
      advancedDiagnosticImage="wavefront_map"
      showScaleBar={false}
      onClose={onClose}
      onLanguageChange={vi.fn()}
      onModeChange={vi.fn()}
      onDisplayModeChange={vi.fn()}
      onAdvancedDiagnosticImageChange={vi.fn()}
      onShowScaleBarChange={vi.fn()}
    />
  );
}

afterEach(async () => {
  onClose.mockClear();
  await i18n.changeLanguage('en');
});

it('lists Privacy Policy and About after the other settings', () => {
  renderDrawer();

  const scaleBar = screen.getByText('Show scale bar');
  const privacyPolicy = screen.getByRole('button', { name: 'Privacy Policy' });
  const about = screen.getByRole('button', { name: 'About' });

  expect(
    scaleBar.compareDocumentPosition(privacyPolicy) & Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy();
  expect(
    privacyPolicy.compareDocumentPosition(about) & Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy();
});

it.each(['Privacy Policy', 'About'])(
  'returns to the settings panel when the %s dialog is closed',
  async (name) => {
    const user = userEvent.setup();
    renderDrawer();

    for (const close of [
      () => user.click(screen.getByRole('button', { name: 'Close' })),
      () => user.keyboard('{Escape}')
    ]) {
      await user.click(screen.getByRole('button', { name }));
      expect(screen.getByRole('dialog', { name })).toBeInTheDocument();
      await close();
      await waitFor(() => {
        expect(screen.queryByRole('dialog', { name })).not.toBeInTheDocument();
      });
      expect(screen.getByRole('button', { name })).toHaveFocus();
    }

    expect(onClose).not.toHaveBeenCalled();
  }
);

it('explains local computation, CDN use, hosting, analytics, storage and policy changes', async () => {
  const user = userEvent.setup();
  renderDrawer();
  await user.click(screen.getByRole('button', { name: 'Privacy Policy' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Privacy Policy' }));

  expect(dialog.getByText(/runs entirely in your web browser/)).toBeInTheDocument();
  expect(dialog.getByText(/^Pyodide lets your browser/)).toBeInTheDocument();
  expect(dialog.getByText(/^prysm is a Python toolkit/)).toBeInTheDocument();
  expect(dialog.getByText(/As a result, your IP address .* may log it/)).toBeInTheDocument();
  expect(dialog.getByText(/cdn\.jsdelivr\.net/)).toBeInTheDocument();
  expect(dialog.getByText(/GitHub Pages and Cloudflare Pages/)).toBeInTheDocument();
  expect(dialog.getByText(/Cloudflare Web Analytics counts page views/)).toBeInTheDocument();
  expect(dialog.getByText(/saves your language/)).toBeInTheDocument();
  expect(dialog.getByText(/subject to change/)).toBeInTheDocument();

  for (const [name, href] of [
    ['jsDelivr privacy policy', 'https://www.jsdelivr.com/terms/privacy-policy'],
    [
      'GitHub privacy statement',
      'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement'
    ],
    ['Cloudflare privacy policy', 'https://www.cloudflare.com/privacypolicy/'],
    ['About Cloudflare Web Analytics', 'https://www.cloudflare.com/web-analytics/']
  ]) {
    const link = dialog.getByRole('link', { name });
    expect(link).toHaveAttribute('href', href);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noreferrer');
  }
});

it('shows the current version, an introduction and the full license', async () => {
  const user = userEvent.setup();
  renderDrawer();
  await user.click(screen.getByRole('button', { name: 'About' }));
  const dialog = screen.getByRole('dialog', { name: 'About' });

  expect(within(dialog).getByText(`Version ${version}`)).toBeInTheDocument();
  expect(within(dialog).getByText(/^This app shows how imperfections/)).toBeInTheDocument();
  expect(dialog).toHaveTextContent(licenseText.replace(/\s+/g, ' ').trim());
});

it.each([
  ['zh-Hant', zhHant],
  ['zh-Hans', zhHans]
])('translates both dialogs to %s', async (language, translation) => {
  const user = userEvent.setup();
  await i18n.changeLanguage(language);
  renderDrawer();

  await user.click(screen.getByRole('button', { name: translation.privacyPolicy.title }));
  expect(screen.getByText(translation.privacyPolicy.cdn.body)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: translation.privacyPolicy.close }));
  await user.click(await screen.findByRole('button', { name: translation.about.title }));
  expect(screen.getByText(translation.about.description)).toBeInTheDocument();
  expect(screen.getByText(translation.about.licenseNote)).toBeInTheDocument();
});

it('defines the same dialog text keys in every language', () => {
  const keysOf = (value: object): string[] =>
    Object.entries(value).flatMap(([key, child]) =>
      typeof child === 'object' ? keysOf(child).map((childKey) => `${key}.${childKey}`) : [key]
    );

  for (const translation of [zhHant, zhHans]) {
    expect(keysOf(translation.privacyPolicy)).toEqual(keysOf(en.privacyPolicy));
    expect(keysOf(translation.about)).toEqual(keysOf(en.about));
  }
});
