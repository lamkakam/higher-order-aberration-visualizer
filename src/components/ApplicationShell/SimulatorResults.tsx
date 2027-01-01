import Box from '@mui/material/Box';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  AdvancedDiagnosticImage,
  SupportedTargetId,
  WavefrontLegendUnit
} from '../../types/domain';
import type { DisplayMode } from '../SettingsDrawer';
import { supplementalDescriptions, targetOptions } from '../lib/simulationConfig';
import type { SimulatedSystem } from './hooks/useSimulationState';
import { desktopStickyTopPx, isPointSourceTarget, mobileStickyTopPx } from './lib/defaults';
import { ResultViewerCard, type ResultLayout, type ResultPanel } from './ResultViewerCard';
import { WavefrontLegendUnitControl } from './WavefrontLegendUnitControl';

interface SimulatorResultsProps {
  readonly advancedDiagnosticImage: AdvancedDiagnosticImage;
  readonly diagnosticsMessage: string;
  readonly displayMode: DisplayMode;
  readonly layout: ResultLayout;
  readonly systems: readonly SimulatedSystem[];
  readonly targetId: SupportedTargetId;
  readonly wavefrontLegendUnit: WavefrontLegendUnit;
  readonly renderStrehlContent: (system: SimulatedSystem) => ReactNode;
  readonly onTargetChange: (targetId: SupportedTargetId) => void;
  readonly onWavefrontLegendUnitChange: (unit: WavefrontLegendUnit) => void;
}

export function SimulatorResults({
  advancedDiagnosticImage,
  diagnosticsMessage,
  displayMode,
  layout,
  systems,
  targetId,
  wavefrontLegendUnit,
  renderStrehlContent,
  onTargetChange,
  onWavefrontLegendUnitChange
}: SimulatorResultsProps) {
  const { t } = useTranslation();
  const isComparing = systems.length > 1;
  const isPointSourceLikeTarget = isPointSourceTarget(targetId);
  const selectedTarget = targetOptions.find((target) => target.id === targetId) ?? targetOptions[0];
  const selectedTargetDescription = t(`targets.${selectedTarget.id}.description`);
  const simulatedImageDescription = t('results.simulatedDescriptionWithTarget', {
    description: selectedTargetDescription
  });
  const psfSupplementalDescription = supplementalDescriptions[targetId]
    ? t(`targets.${targetId}.supplementalDescription`)
    : undefined;

  function createPanels({ diagnosticImages, image }: SimulatedSystem): readonly ResultPanel[] {
    const imageState = {
      statusText: diagnosticsMessage,
      isLoading: image.isLoading,
      error: image.error
    };
    const simulatedImagePanel: ResultPanel = {
      ...imageState,
      id: 'simulated-image',
      title: t('results.simulatedImage'),
      altText: t('results.convolvedAltWithTarget', { description: selectedTargetDescription }),
      imageUrl: image.result?.imageUrl,
      description: simulatedImageDescription,
      supplementalDescription:
        isComparing && isPointSourceLikeTarget ? t('comparison.pointSourceNote') : undefined
    };
    const psfPanel: ResultPanel = {
      ...imageState,
      id: 'psf',
      imageUrl: image.result?.psfImageUrl,
      title: t('results.psf'),
      description: t('results.psfDescription'),
      supplementalDescription: psfSupplementalDescription,
      altText: t('results.psfAlt')
    };
    const diagnosticState = {
      ...imageState,
      id: 'diagnostic',
      error: image.error ?? diagnosticImages.error
    };
    // A finished simulation still waits for its diagnostics on the scales shared with the other.
    const isDiagnosticLoading = (imageUrl: string | undefined) =>
      image.isLoading || (image.result !== undefined && imageUrl === undefined);
    const wavefrontPanel: ResultPanel = {
      ...diagnosticState,
      imageUrl: diagnosticImages.wavefrontImageUrl,
      isLoading: isDiagnosticLoading(diagnosticImages.wavefrontImageUrl),
      title: t('results.wavefrontMap'),
      description: t('results.wavefrontDescription'),
      supplementalDescription: isComparing ? t('comparison.wavefrontNote') : undefined,
      altText: t('results.wavefrontAlt'),
      bottomContent: (
        <WavefrontLegendUnitControl
          wavefrontLegendUnit={wavefrontLegendUnit}
          onWavefrontLegendUnitChange={onWavefrontLegendUnitChange}
        />
      )
    };
    const mtfPanel: ResultPanel = {
      ...diagnosticState,
      imageUrl: diagnosticImages.mtfImageUrl,
      isLoading: isDiagnosticLoading(diagnosticImages.mtfImageUrl),
      title: t('results.mtf'),
      description: t('results.mtfDescription'),
      supplementalDescription: isComparing ? t('comparison.mtfNote') : undefined,
      altText: t('results.mtfAlt')
    };
    const selectedDiagnosticPanel =
      advancedDiagnosticImage === 'mtf' ? mtfPanel : wavefrontPanel;

    if (displayMode === 'basic') {
      return [simulatedImagePanel];
    }

    return isPointSourceLikeTarget
      ? [simulatedImagePanel, selectedDiagnosticPanel]
      : [simulatedImagePanel, psfPanel, selectedDiagnosticPanel];
  }

  const [result, comparison] = systems.map((system) => ({
    panels: createPanels(system),
    strehlContent: renderStrehlContent(system)
  }));

  return (
    <Box
      sx={{
        // Hides page content scrolling through the gap above the sticky card.
        '&::before': {
          bgcolor: 'background.default',
          bottom: 0,
          content: '""',
          left: 0,
          position: 'absolute',
          right: 0,
          top: { xs: `-${mobileStickyTopPx}px`, sm: `-${desktopStickyTopPx}px` }
        },
        minWidth: 0,
        position: 'sticky',
        top: { xs: mobileStickyTopPx, sm: desktopStickyTopPx },
        zIndex: 3
      }}
    >
      <ResultViewerCard
        panels={result.panels}
        layout={layout}
        strehlContent={result.strehlContent}
        comparison={comparison}
        targetId={targetId}
        onTargetChange={onTargetChange}
      />
    </Box>
  );
}
