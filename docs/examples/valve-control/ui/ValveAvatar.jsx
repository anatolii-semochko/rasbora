import React from 'react'
import { useProcessLiveState } from 'src/api/useLiveProcess'
import ArcGauge from 'src/components/indicators/ArcGauge'
import { limitsOf, thermometer } from './gauge'

const ValveAvatar = ({ process }) => {
  const live = useProcessLiveState(process.id)
  const m = live.metrics ?? process.metrics ?? {}
  return (
    // a size of its own: the card scales the picture to its block
    <div style={{ width: 220 }}>
      <ArcGauge
        value={m.temperature}
        limits={limitsOf(process.config)}
        unit="°C"
        decimals={1}
        icon={thermometer}
        label="Temperature"
      />
    </div>
  )
}

export default ValveAvatar
