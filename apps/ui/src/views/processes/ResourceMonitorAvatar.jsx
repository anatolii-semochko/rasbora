import React from 'react'
import ArcGauge from '../../components/indicators/ArcGauge'
import { useResourceGroups } from './resourceGauges'

// The Resource monitor's Dashboard avatar (dashboardRegistry.js `avatars`): the computer's gauges, two in
// a row, filling the card's picture block.
const ResourceMonitorAvatar = ({ process }) => {
  const [{ gauges }] = useResourceGroups(process)
  return (
    <div className="resource-avatar">
      {gauges.map((g) => (
        <div key={g.key}>
          <ArcGauge {...g} />
          <span>{g.label}</span>
        </div>
      ))}
    </div>
  )
}

export default ResourceMonitorAvatar
