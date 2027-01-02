import React, { useState } from 'react'
import { CButton } from '@coreui/react'
import { api } from 'src/api/client'
import { useProcessLiveState } from 'src/api/useLiveProcess'
import { useCan } from 'src/access'
import { useConfirmModal } from 'src/hooks/useConfirmModal'
import { packageT } from 'src/i18n'
import ArcGauge from 'src/components/indicators/ArcGauge'
import SeriesChart from 'src/components/charts/SeriesChart'
import StatTile from 'src/components/StatTile'
import KeyValue from 'src/components/KeyValue'
import { limitsOf, thermometer } from './gauge'

// the package's words, then the core's
const t = packageT('valve-control')

const ValvePanel = ({ process }) => {
  const live = useProcessLiveState(process.id)
  const m = live.metrics ?? process.metrics ?? {}
  const { target, warnBelow } = process.config
  const mayControl = useCan()('processes.control', { process: process.id })
  const { confirm, modal } = useConfirmModal()
  const [error, setError] = useState(null)
  const key = `process:${process.id}:temperature`

  const open = async () => {
    if (!(await confirm({ body: t('Open the valve for 10 minutes?') }))) return
    try {
      await api.sendProcessCommand(process.id, 'open', { minutes: 10 })
      setError(null)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="d-flex flex-wrap gap-4 align-items-center p-3">
      <div style={{ width: 190 }}>
        <ArcGauge
          value={m.temperature}
          limits={limitsOf(process.config)}
          unit="°C"
          decimals={1}
          icon={thermometer}
          label={t('Temperature')}
        />
      </div>
      <div className="d-flex flex-column gap-3">
        <StatTile label={t('Target')}>
          <KeyValue value={target} decimals={1} unit="°C" />
        </StatTile>
        <StatTile label={t('Valve')}>{m.open === 1 ? t('opened') : t('closed')}</StatTile>
        {mayControl && (
          <CButton size="sm" color="primary" variant="outline" onClick={open}>
            {t('Open for 10 min')}
          </CButton>
        )}
        {error && <div className="small text-danger">{error}</div>}
      </div>
      <div style={{ flex: '1 1 320px' }}>
        <SeriesChart
          keys={[key]}
          labels={[t('Temperature, °C')]}
          limits={{ [key]: warnBelow != null ? [{ value: warnBelow, level: 'warning' }] : [] }}
          range={{ [key]: [0, 40] }}
          refreshMs={60000}
          summary
        />
      </div>
      {modal}
    </div>
  )
}

export default ValvePanel
