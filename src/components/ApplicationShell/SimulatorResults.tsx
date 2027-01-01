import Box from '@mui/material/Box';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  AdvancedDiagnosticImage,
  SupportedTargetId,
  WavefrontLegendUnit
} from '../../types/domain';
import type { ConvolvedImageResult } from '../../workers/types';
import type { DisplayMode } from '../SettingsDrawer';
import { supplementalDescriptions, targetOptions } from '../lib/simulationConfig';
import { desktopStickyTopPx, mobileStickyTopPx } from './lib/defaults';
import { ResultViewerCard, type ResultLayout, type ResultPanel } from './ResultViewerCard';
import { WavefrontLegendUnitControl } from './WavefrontLegendUnitControl';

interface SimulatorResultsProps {
  readonly approximateStrehlContent?: ReactNode;
  readonly diagnosticsMessage: string;
  readonly displayMode: DisplayMode;
  readonly error?: string;
  readonly isImageLoading: boolean;
  readonly layout: ResultLayout;
  readonly result?: ConvolvedImageResult;
  readonly targetId: SupportedTargetId;
  readonly advancedDiagnosticImage: AdvancedDiagnosticImage;
  readonly wavefrontLegendUnit: WavefrontLegendUnit;
  readonly onTargetChange: (targetId: SupportedTargetId) => void;
  readonly onWavefrontLegendUnitChange: (unit: WavefrontLegendUnit) => void;
}

export function SimulatorResults({
  approximateStrehlContent,
  diagnosticsMessage,
  displayMode,
  error,
  isImageLoading,
  layout,
  result,
  targetId,
  advancedDiagnosticImage,
  wavefrontLegendUnit,
  onTargetChange,
  onWavefrontLegendUnitChange
}: SimulatorResultsProps) {
  const { t } = useTranslation();
  const selectedTarget = targetOptions.find((target) => target.id === targetId) ?? targetOptions[0];
  const selectedTargetDescription = t(`targets.${selectedTarget.id}.description`);
  const simulatedImageDescription = t('results.simulatedDescriptionWithTarget', {
    description: selectedTargetDescription
  });
  const psfSupplementalDescription = supplementalDescriptions[targetId]
    ? t(`targets.${targetId}.supplementalDescription`)
    : undefined;
  const simulatedImagePanel: ResultPanel = {
    id: 'simulated-image',
    title: t('results.simulatedImage'),
    altText: t('results.convolvedAltWithTarget', { description: selectedTargetDescription }),
    imageUrl: result?.imageUrl,
    statusText: diagnosticsMessage,
    isLoading: isImageLoading,
    error,
    description: simulatedImageDescription
  };
  const psfPanel: ResultPanel = {
    id: 'psf',
    imageUrl: result?.psfImageUrl,
    statusText: diagnosticsMessage,
    isLoading: isImageLoading,
    error,
    title: t('results.psf'),
    description: t('results.psfDescription'),
    supplementalDescription: psfSupplementalDescription,
    altText: t('results.psfAlt')
  };
  const isPointSourceLikeTarget =
    targetId === 'point_source' || targetId === 'wide_point_source';
  const wavefrontPanel: ResultPanel = {
    id: 'diagnostic',
    imageUrl: result?.wavefrontImageUrl,
    statusText: diagnosticsMessage,
    isLoading: isImageLoading,
    error,
    title: t('results.wavefrontMap'),
    description: t('results.wavefrontDescription'),
    altText: t('results.wavefrontAlt'),
    bottomContent: (
      <WavefrontLegendUnitControl
        wavefrontLegendUnit={wavefrontLegendUnit}
        onWavefrontLegendUnitChange={onWavefrontLegendUnitChange}
      />
    )
  };
  const mtfPanel: ResultPanel = {
    id: 'diagnostic',
    imageUrl: result?.mtfImageUrl,
    statusText: diagnosticsMessage,
    isLoading: isImageLoading,
    error,
    title: t('results.mtf'),
    description: t('results.mtfDescription'),
    altText: t('results.mtfAlt')
  };
  const selectedDiagnosticPanel =
    advancedDiagnosticImage === 'mtf' ? mtfPanel : wavefrontPanel;
  const panels =
    displayMode === 'basic'
      ? [simulatedImagePanel]
      : isPointSourceLikeTarget
        ? [simulatedImagePanel, selectedDiagnosticPanel]
        : [simulatedImagePanel, psfPanel, selectedDiagnosticPanel];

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
        panels={panels}
        layout={layout}
        strehlContent={approximateStrehlContent}
        targetId={targetId}
        onTargetChange={onTargetChange}
      />
    </Box>
  );
}
