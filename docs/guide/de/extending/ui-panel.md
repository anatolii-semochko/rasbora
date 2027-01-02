---
title: "Ein eigenes Panel"
description: "Ein funktionierendes Paket Schritt für Schritt: aktuelle Werte, Anzeige, Diagramm, Knopf mit Rückfrage, Karte für das Dashboard."
order: 1
---

Auch ohne Panel hat ein Prozess seine Zeile auf der Seite „Prozesse“ und ein Formular für die Einstellungen. Ein Panel lohnt sich, wenn man auf einen Blick sehen soll, was gerade geschieht. Hier ist ein ganzes kleines Paket: Ein Ventil hält eine Temperatur. Kopieren Sie es und ändern Sie, was Sie brauchen.

![Das fertige Panel: Anzeige, Solltemperatur, Zustand des Ventils, Knopf und Tagesdiagramm](screen:extending-panel)

```
plugins/valve-control/
  process.ts        model.ts        model.test.ts
  api.ts
  ui/
    register.js     gauge.jsx
    ValvePanel.jsx  ValveAvatar.jsx
    locales/uk.json  de.json  es.json
```

Der ganze Ordner liegt im Repository des Kerns: `docs/examples/valve-control/`.

Den Prozess und seine Einstellungen beschreibt die Seite [Ein Prozess im Detail](../process-code/).

## 1. Das Panel anmelden

`ui/register.js` findet der Build von selbst. Die Datei sagt, zu welcher Prozessart das Panel gehört, und bietet dieselbe Ansicht dem Dashboard an:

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

Drei Register nehmen alles auf, was ein Paket beisteuern kann:

- `processTypeRegistry` - das Panel eines Prozesses und ein eigenes Einstellungsformular;
- `deviceTypeRegistry` - das Aussehen eines Geräts auf der Seite „Geräte“ und im Simulator;
- `dashboardRegistry` - Komponenten und kleine Bilder für die Karten des Dashboards.

## 2. Das Panel schreiben

Die Komponente bekommt `process`: dessen `id`, `name` und `config`. Die aktuellen Werte liefert `useProcessLiveState`. Bis die erste Nachricht eintrifft, nehmen Sie die Werte, die mit der Seite geladen wurden.

Was Panel und Karte gemeinsam brauchen, liegt in `ui/gauge.jsx`:

```jsx
import React from 'react'

export const limitsOf = ({ warnBelow }) => ({ min: 0, max: 40, warnLow: warnBelow })

// 24 x 24, strokes only: the gauge gives them the text's colour
export const thermometer = <path d="M14 13.5V5a2.5 2.5 0 0 0-5 0v8.5a4.5 4.5 0 1 0 5 0z" />
```

Und das Panel selbst, `ui/ValvePanel.jsx`:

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

Worauf es ankommt:

- **Das Panel schreibt nie in ein Gerät.** Es schickt dem Prozess einen Befehl, und der Prozess entscheidet. So gelten Grenzen, Handbetrieb und Protokoll weiter.
- **Der Knopf hängt von den Rechten ab.** `useCan` blendet ihn nur aus; der Server prüft jeden Befehl noch einmal.
- **Kein Wert ist keine Null.** Ohne Messwert zeigt die Anzeige einen Strich.

## 3. Ein kleines Bild für die Karte

Das Dashboard passt das Bild seinem Platz an. Geben Sie ihm deshalb eine feste Größe:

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

## 4. Einstellungen ohne eine Zeile React

Schreiben Sie `"x-ui": "form"` in das Schema der Einstellungen. Das Formular im Fenster des Prozesses entsteht dann daraus: Beschriftungen, Grenzen, Vorgabewerte. Das Beispiel steht in [`api.ts`](../process-code/#einstellungen-mit-prüfung).

Ein eigenes Formular brauchen Sie nur, wenn Felder voneinander abhängen. Angemeldet wird es mit `registerSettingsSection`; ein kurzes Beispiel im Kern ist `ResourceMonitorSettingsSection.jsx`.

## 5. Die Wörter übersetzen

```js
import { packageT } from 'src/i18n'
const t = packageT('valve-control') // the package's folder name
```

Der englische Text ist der Schlüssel. Die Übersetzungen liegen in `ui/locales/`; die Skripte, die sie sammeln, sind [hier](../#übersetzungen) beschrieben. Fehlt ein Wort in Ihrer Datei, wird es im Kern gesucht. Kann es dort etwas anderes bedeuten, nehmen Sie eine längere Wendung.

## 6. Ansehen

```
docker compose build ui && docker compose up -d ui
```

Öffnen Sie **Prozesse** und klappen Sie die Zeile auf. Auf das Dashboard kommt die Ansicht über **Service - Konfiguration - Dashboard**: neue Karte, Komponente „Valve control“.

Das Panel bleibt leer? Sehen Sie zuerst in die Konsole des Browsers und prüfen Sie dann, ob die Art in `register.js` dieselbe ist wie in `process.ts`.
