---
title: "Un panel propio"
description: "Un paquete que funciona, paso a paso: valores en vivo, indicador, gráfico, botón con confirmación y tarjeta para el Panel."
order: 1
---

Un proceso sin panel ya tiene su fila en la página «Procesos» y un formulario de ajustes. Un panel merece la pena cuando hay que ver de un vistazo qué está pasando. Aquí tiene un paquete pequeño y completo: una válvula mantiene una temperatura. Cópielo y cambie lo que necesite.

![El panel terminado: indicador, temperatura deseada, estado de la válvula, botón y gráfico del día](screen:extending-panel)

```
plugins/valve-control/
  process.ts        model.ts        model.test.ts
  api.ts
  ui/
    register.js     gauge.jsx
    ValvePanel.jsx  ValveAvatar.jsx
    locales/uk.json  de.json  es.json
```

La carpeta completa está en el repositorio del núcleo: `docs/examples/valve-control/`.

El proceso y sus ajustes están en la página [Un proceso a fondo](../process-code/).

## 1. Presente el panel a la interfaz

La compilación encuentra `ui/register.js` por sí sola. El archivo dice a qué tipo de proceso pertenece el panel y ofrece la misma vista al Panel:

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

Tres registros recogen todo lo que puede aportar un paquete:

- `processTypeRegistry` - el panel de un proceso y su propio formulario de ajustes;
- `deviceTypeRegistry` - el aspecto de un dispositivo en la página «Dispositivos» y en el simulador;
- `dashboardRegistry` - componentes e imágenes pequeñas para las tarjetas del Panel.

## 2. Escriba el panel

El componente recibe `process`: su `id`, `name` y `config`. Los valores en vivo los da `useProcessLiveState`. Hasta que llegue el primer mensaje, use los que se cargaron con la página.

Lo que comparten el panel y la tarjeta está en `ui/gauge.jsx`:

```jsx
import React from 'react'

export const limitsOf = ({ warnBelow }) => ({ min: 0, max: 40, warnLow: warnBelow })

// 24 x 24, strokes only: the gauge gives them the text's colour
export const thermometer = <path d="M14 13.5V5a2.5 2.5 0 0 0-5 0v8.5a4.5 4.5 0 1 0 5 0z" />
```

Y el panel, `ui/ValvePanel.jsx`:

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

Lo importante:

- **El panel nunca escribe en un dispositivo.** Envía un comando al proceso, y el proceso decide. Así siguen valiendo los límites, el modo manual y el registro.
- **El botón depende de los permisos.** `useCan` solo lo oculta; el servidor comprueba cada comando otra vez.
- **Sin valor no es cero.** Cuando no hay lectura, el indicador muestra una raya.

## 3. Una imagen pequeña para la tarjeta

El Panel ajusta la imagen a su hueco, así que dele un tamaño fijo:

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

## 4. Ajustes sin una línea de React

Ponga `"x-ui": "form"` en el esquema de ajustes y el formulario de la ventana del proceso se dibujará a partir de él: rótulos, límites y valores por defecto. El ejemplo está en [`api.ts`](../process-code/#ajustes-con-comprobación).

Solo necesita un formulario propio si unos campos dependen de otros. Se registra con `registerSettingsSection`; un ejemplo breve del núcleo es `ResourceMonitorSettingsSection.jsx`.

## 5. Traduzca las palabras

```js
import { packageT } from 'src/i18n'
const t = packageT('valve-control') // the package's folder name
```

La clave es el texto en inglés. Las traducciones están en `ui/locales/`, y los scripts que las reúnen se explican [aquí](../#traducciones). Si falta una palabra en su archivo, se busca en el núcleo. Cuando allí pueda significar otra cosa, use una frase más larga.

## 6. Véalo

```
docker compose build ui && docker compose up -d ui
```

Abra **Procesos** y despliegue la fila. Para llevar la vista al Panel: **Servicio - Configuración - Panel**, tarjeta nueva, componente «Valve control».

¿El panel está vacío? Mire primero la consola del navegador y compruebe después que el tipo de `register.js` es el mismo que el de `process.ts`.
