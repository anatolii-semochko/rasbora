---
title: "A panel of your own"
description: "One working package step by step: live values, a gauge, a chart, a button with a confirmation, a card for the Dashboard."
order: 1
---

A process without a panel already has a row on the Processes page and a settings form. A panel is worth writing when a person has to see at a glance what is going on. Below is a whole small package: a valve keeps a temperature. Copy it and change what you need.

![The finished panel: a gauge, the target, the valve's state, a button and the day's chart](screen:extending-panel)

```
plugins/valve-control/
  process.ts        model.ts        model.test.ts
  api.ts
  ui/
    register.js     gauge.jsx
    ValvePanel.jsx  ValveAvatar.jsx
    locales/uk.json  de.json  es.json
```

The whole folder is in the core's repository: `docs/examples/valve-control/`.

The process and its settings are on the page [A process in depth](../process-code/).

## 1. Tell the interface about the panel

`ui/register.js` is found by itself at build time. It says which process kind the panel belongs to and offers the same view to the Dashboard:

```js
import { processTypeRegistry } from 'src/processTypeRegistry'
import { dashboardRegistry } from 'src/dashboardRegistry'
import ValvePanel from './ValvePanel'
import ValveAvatar from './ValveAvatar'

processTypeRegistry.registerPanel('valve-control', ValvePanel)

dashboardRegistry.registerComponent({
  key: 'valve.panel',
  title: 'Valve control',
  processKind: 'valve-control',
  Component: ValvePanel,
  avatars: [{ key: 'now', title: 'Temperature now', Component: ValveAvatar }],
})
```

Three registries take everything a package can add:

- `processTypeRegistry` - a process's panel and its own settings form;
- `deviceTypeRegistry` - how a device looks on the Devices page and in the simulator;
- `dashboardRegistry` - components and small pictures for the Dashboard's cards.

## 2. Write the panel

The component receives `process`: its `id`, `name` and `config`. The live values come from `useProcessLiveState`. Until the first message arrives, take those loaded with the page.

What the panel and the card share lies in `ui/gauge.jsx`:

```jsx
import React from 'react'

export const limitsOf = ({ warnBelow }) => ({ min: 0, max: 40, warnLow: warnBelow })

// 24 x 24, strokes only: the gauge gives them the text's colour
export const thermometer = <path d="M14 13.5V5a2.5 2.5 0 0 0-5 0v8.5a4.5 4.5 0 1 0 5 0z" />
```

And the panel itself, `ui/ValvePanel.jsx`:

```jsx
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
```

What matters here:

- **The panel never writes to a device.** It sends a command to the process, and the process decides. The limits, manual mode and the log all stay in force.
- **The button depends on the rights.** `useCan` only hides it; the server checks every command again.
- **No value is not a zero.** The gauge shows a dash when there is no reading.

## 3. A small picture for the card

The Dashboard scales the picture to its block, so give it a fixed size:

```jsx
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
```

## 4. Settings without a line of React

Put `"x-ui": "form"` into the settings schema, and the form in the process's window is drawn from it: labels, limits, default values. It is in [`api.ts`](../process-code/#settings-with-a-check).

You need a form of your own only where fields depend on each other. Register it with `registerSettingsSection`; a short example is `ResourceMonitorSettingsSection.jsx` in the core.

## 5. Translate the words

```js
import { packageT } from 'src/i18n'
const t = packageT('valve-control') // the package's folder name
```

The English text is the key. The translations lie in `ui/locales/`; the scripts that collect them are described [here](../#translations). A word missing from your file is looked for in the core's, so give it a longer phrase when the meaning may differ.

## 6. See it

```
docker compose build ui && docker compose up -d ui
```

Open **Processes** and expand the row. To put the view on the Dashboard: **Service - Config - Dashboard**, a new card, component "Valve control".

The panel is empty? Look at the browser's console first, then check that the kind in `register.js` is the same as in `process.ts`.
