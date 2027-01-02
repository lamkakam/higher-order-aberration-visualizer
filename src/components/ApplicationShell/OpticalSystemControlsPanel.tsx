import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ApertureSettings, SystemId } from '../../types/domain';
import type { ApertureMaskResult } from '../../workers/types';
import { OpticalSystemConfigCard, SeeingControls } from '../OpticalSystemConfigCard';
import type { DisplayMode } from '../SettingsDrawer';
import { SystemBadge } from '../SystemBadge';
import type { SimulatedSystem } from './hooks/useSimulationState';

interface OpticalSystemControlsPanelProps {
  readonly diagnosticWavelengthNm: number;
  readonly displayMode: DisplayMode;
  readonly layout: 'columns' | 'tabs';
  readonly systems: readonly SimulatedSystem[];
  readonly onRenderApertureMask: (value: ApertureSettings) => Promise<ApertureMaskResult>;
}

export function OpticalSystemControlsPanel({
  diagnosticWavelengthNm,
  displayMode,
  layout,
  systems,
  onRenderApertureMask
}: OpticalSystemControlsPanelProps) {
  const { t } = useTranslation();
  const [selectedSystemId, setSelectedSystemId] = useState<SystemId>('A');
  const isComparing = systems.length > 1;
  const showTabs = isComparing && layout === 'tabs';
  const visibleSystems = showTabs
    ? systems.filter((system) => system.id === selectedSystemId)
    : systems;
  const systemTabs = showTabs ? (
    <Tabs
      aria-label={t('comparison.systems')}
      value={selectedSystemId}
      variant="fullWidth"
      onChange={(_, nextSystemId: SystemId) => {
        setSelectedSystemId(nextSystemId);
      }}
    >
      {systems.map(({ id }) => (
        <Tab
          key={id}
          icon={<SystemBadge systemId={id} />}
          iconPosition="start"
          label={t('comparison.system', { system: id })}
          value={id}
          sx={{ gap: 1, minHeight: 48, textTransform: 'none' }}
        />
      ))}
    </Tabs>
  ) : undefined;

  return (
    <Box
      sx={{
        alignItems: 'start',
        display: 'grid',
        gap: 3,
        gridTemplateColumns: `repeat(${visibleSystems.length}, minmax(0, 1fr))`
      }}
    >
      {visibleSystems.map(({ id, state, requestNewSeeingSnapshot, update }) => (
        <Box
          key={id}
          {...(isComparing
            ? { role: 'group', 'aria-label': t('comparison.system', { system: id }) }
            : {})}
        >
          <OpticalSystemConfigCard
            apertureDiameterMm={state.apertureDiameterMm}
            apertureSettings={state.apertureSettings}
            displayMode={displayMode}
            seeingControls={
              <SeeingControls
                apertureDiameterMm={state.apertureDiameterMm}
                fwhmSeeingArcsec={state.fwhmSeeingArcsec}
                seeingExposure={state.seeingExposure}
                selectedDisplayWavelengthNm={diagnosticWavelengthNm}
                onFwhmSeeingArcsecChange={(fwhmSeeingArcsec) => {
                  update({ fwhmSeeingArcsec });
                }}
                onNewSnapshot={requestNewSeeingSnapshot}
                onSeeingExposureChange={(seeingExposure) => {
                  update({ seeingExposure });
                }}
              />
            }
            systemId={isComparing && !showTabs ? id : undefined}
            systemTabs={systemTabs}
            onApertureChange={(apertureDiameterMm) => {
              update({ apertureDiameterMm });
            }}
            onApertureSettingsChange={(apertureSettings) => {
              update({ apertureSettings });
            }}
            onRenderApertureMask={onRenderApertureMask}
          />
        </Box>
      ))}
    </Box>
  );
}
