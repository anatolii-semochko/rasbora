import React from 'react'
import ArcGauge from '../../components/indicators/ArcGauge'
import SeriesChart, { ChartSize } from '../../components/charts/SeriesChart'
import { useResourceGroups } from './resourceGauges'

// a chart beside its gauge, px; the history is read again this often
const CHART_H = 150
const REFRESH_MS = 60_000

const limitLines = ({ limits }) =>
  [
    { value: limits.errLow, level: 'critical' },
    { value: limits.warnLow, level: 'warning' },
    { value: limits.warnHigh, level: 'warning' },
    { value: limits.errHigh, level: 'critical' },
  ].filter((l) => l.value != null)

/**
 * The "resource-monitor" process's panel (AGENTS.md section 21, redone 2027-01-02): a tile per reading -
 * its gauge with the warning / error zones, beside it the day's history with the same two thresholds.
 * The values live (the shared WebSocket feed), the history from the recorded series. The thresholds are
 * set in the process's settings (ResourceMonitorSettingsSection), not here.
 */
const ResourceMonitorPanel = ({ process }) => {
  const groups = useResourceGroups(process)
  return (
    <ChartSize.Provider value={CHART_H}>
      <div className="resource-monitor">
        {groups.map((group) => (
          <section key={group.key}>
            {groups.length > 1 && <h6 className="mb-2">{group.title}</h6>}
            <div className="resource-tiles">
              {group.gauges.map((g) => (
                <div key={g.key} className="resource-tile">
                  <div className="resource-gauge">
                    <ArcGauge {...g} />
                    <div className="fw-semibold">{g.label}</div>
                    <div className="small text-body-secondary">{g.note || '\u00a0'}</div>
                  </div>
                  <div className="resource-chart">
                    <SeriesChart
                      keys={[g.series]}
                      labels={[`${g.label}, ${g.unit}`]}
                      colors={['var(--cui-info)']}
                      limits={{ [g.series]: limitLines(g) }}
                      range={{ [g.series]: [g.limits.min, g.limits.max] }}
                      refreshMs={REFRESH_MS}
                      tint
                      summary
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </ChartSize.Provider>
  )
}

export default ResourceMonitorPanel
