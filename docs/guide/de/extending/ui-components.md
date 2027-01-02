---
title: "Fertige UI-Komponenten"
description: "Anzeigen, Diagramme, Tabellen, Fenster und Hooks, die die Oberfläche schon hat: wo sie liegen, was sie annehmen, mit Codebeispielen."
order: 2
---

Die Oberfläche besteht aus gemeinsamen Teilen, und Ihr Paket darf sie alle benutzen. Ihr Panel sieht dann aus wie der Rest des Systems, folgt dem hellen und dunklen Design und läuft auf dem Telefon. Sie schreiben nur, was wirklich Ihres ist.

![Anzeigen mit farbigen Zonen und Tagesdiagramme - fertige Komponenten](screen:resource-monitor-node)

## Wo sie liegen

Im Repository des Kerns, Ordner `apps/ui/src`. In Ihrem Code beginnt derselbe Pfad mit `src/`:

```js
import ArcGauge from 'src/components/indicators/ArcGauge'
```

Zu installieren ist nichts: Ihr Ordner `ui/` wird zusammen mit der Oberfläche des Kerns gebaut. Gewöhnliche Knöpfe, Felder und Dialoge kommen aus [CoreUI for React](https://coreui.io/react/docs/getting-started/introduction/), Paket `@coreui/react`.

Jede Datei beginnt mit einem Kommentar: was die Komponente tut und was jeder Parameter bedeutet. Genauer ist keine Beschreibung; diese Seite zeigt nur die Auswahl.

Es sind die eigenen Dateien der Oberfläche, keine getrennte Bibliothek mit fester Schnittstelle. Lesen Sie vor dem Wechsel auf eine neue Version des Kerns `CHANGELOG.md` und bauen Sie Ihre Panels einmal damit.

## Zahlen

- **`KeyValue`** - Eine Zahl mit Einheit: fett, mit gleich breiten Ziffern.\
  `src/components/KeyValue`
- **`StatTile`** - Eine kleine Beschriftung, darunter die Zahl.\
  `src/components/StatTile`
- **`SummaryLine`** - Eine Zeile aus Zahlen und Wörtern: „84 % - 169 von 268 kWh“.\
  `src/components/SummaryLine`

```jsx
import KeyValue from 'src/components/KeyValue'
import StatTile from 'src/components/StatTile'
import SummaryLine from 'src/components/SummaryLine'

<StatTile label="Power" hint="Now">
  <KeyValue value={12.4} decimals={1} unit="kW" />
</StatTile>

<SummaryLine title="Batteries" items={[{ v: '84' }, '% -', { v: '169' }, 'of 268 kWh']} />
```

## Anzeigen und Lampen

- **`ArcGauge`** - Ein Bogen mit farbigen Zonen und beschrifteten Grenzen. Für ein Panel die erste Wahl.\
  `src/components/indicators/ArcGauge`
- **`RoundGauge`** - Eine runde Anzeige in Ihrem eigenen `<svg>`: nimmt `x`, `y`, `r`.\
  `src/components/indicators/RoundGauge`
- **`PrecisionRoundGauge`** - Dasselbe mit feiner Skala und Zeiger.\
  `src/components/indicators/PrecisionRoundGauge`
- **`StatusIndicator`** - Eine Lampe: an oder aus, die Farbe bestimmen Sie.\
  `src/components/indicators/StatusIndicator`
- **`PulseDot`** - Ein Punkt, der bei jedem Schlag blinkt und dunkel bleibt, wenn keiner mehr kommt.\
  `src/components/indicators/PulseDot`

```jsx
import ArcGauge from 'src/components/indicators/ArcGauge'

// a threshold left out is not drawn
const limits = { min: 0, max: 60, errLow: 10, warnLow: 15, warnHigh: 35, errHigh: 40 }

<div style={{ width: 190 }}>
  <ArcGauge value={33.7} limits={limits} unit="°C" decimals={1} label="Cabinet" />
</div>
```

`ArcGauge` füllt die ganze Breite seines Kastens. Geben Sie deshalb dem Kasten eine Breite.

## Diagramme

- **`SeriesChart`** - Der Tag als Linie, für eine oder mehrere Reihen: mit Grenzen und dem Wert unter dem Zeiger.\
  `src/components/charts/SeriesChart`
- **`useChartHover`**, **`HoverMarks`** - Derselbe Zeiger für ein Diagramm, das Sie selbst zeichnen.\
  `src/components/charts/ChartHover`

```jsx
import SeriesChart from 'src/components/charts/SeriesChart'

const key = (k) => `process:${process.id}:${k}`

<SeriesChart
  keys={[key('temperature'), [key('fanDuty'), key('fanCommand')]]}
  labels={['Temperature, °C', 'Fan, %']}
  legends={[null, ['Duty', 'Command']]}
  limits={{ [key('temperature')]: [
    { value: 35, level: 'warning' },
    { value: 40, level: 'critical' },
  ] }}
  range={{ [key('temperature')]: [0, 60] }}
  refreshMs={60000}
  summary
/>
```

- Ein Schlüssel lautet `process:<id>:<Name>` bei einer Reihe, die der Prozess angemeldet hat, und `device:<id>` bei der eines Geräts.
- Ein Array innerhalb von `keys` legt mehrere Linien in ein Diagramm.
- Ohne `range` passt sich die Achse den Werten des Tages an. Mit `range` steht sie fest: gut, wenn die Grenzen wichtiger sind als die Form der Linie.
- Noch keine Punkte? Der Prozess muss die [Reihe zuerst anmelden](../process-code/#verlauf-für-die-diagramme).

## Knöpfe, Felder, Auswahl

- **`Switch`** - Ein großer Ein-/Aus-Schalter.\
  `src/components/Switch`
- **`NumericStepper`** - Eine Zahl mit Plus und Minus; halten Sie den Knopf, läuft sie weiter.\
  `src/views/devices/NumericStepper`
- **`IconButton`** - Ein Knopf mit Symbol, so hoch wie die Felder daneben.\
  `src/components/IconButton`
- **`SearchChecklist`** - Eine lange Liste zum Ankreuzen, mit Suche und „Nur ausgewählte“.\
  `src/components/SearchChecklist`
- **`useConfirmModal`** - „Sind Sie sicher?“ vor einer heiklen Aktion: gibt ein Promise zurück.\
  `src/hooks/useConfirmModal`

## Reiter und Fenster

- **`ViewTabs`**, **`useSavedTab`** - Die Reiter einer Dashboard-Komponente; der offene wird gemerkt.\
  `src/components/ViewTabs`
- **`SubTabs`** - Kleine Reiter in einem Panel oder Fenster.\
  `src/components/SubTabs`
- **`UnitPopup`** - Das Fenster einer Maschine: Status, Diagramme, Modell, Foto und Karte. Die letzten drei kommen von selbst aus dem Knoten.\
  `src/components/nodeInfo/UnitPopup`

![Das Fenster einer Maschine: Messwerte, Tagesdiagramme und Reiter](screen:common-unit-popup)

```jsx
import UnitPopup from 'src/components/nodeInfo/UnitPopup'

{open && (
  <UnitPopup
    nodeId={process.config.nodeId}
    processId={process.id}
    charts={<SeriesChart keys={[key('temperature')]} labels={['Temperature, °C']} />}
    onClose={() => setOpen(false)}
  >
    <StatTile label="Temperature"><KeyValue value={m.temperature} decimals={1} unit="°C" /></StatTile>
  </UnitPopup>
)}
```

## Tabellen

- **`TableSearchInput`** - Ein Suchfeld, das wartet, bis Sie fertig getippt haben.\
  `src/components/table/TableSearchInput`
- **`TablePagination`** - Seiten und Zahl der Zeilen.\
  `src/components/table/TablePagination`
- **`DateRangeFilter`** - Von - bis, Datum und Uhrzeit.\
  `src/components/table/DateRangeFilter`
- **`ResetFiltersButton`** - Ein Knopf, der alle Filter zurücksetzt.\
  `src/components/ResetFiltersButton`
- **`ExpandToggleButton`** - Der Pfeil, der eine Zeile aufklappt.\
  `src/components/table/ExpandToggleButton`
- **`NarrowFields`**, **`WIDE_ONLY`** - Spalten, die das Telefon ausblendet, und dieselben Werte als Zeilen darunter.\
  `src/components/table/narrow`
- **`FileTable`** - Dateien mit Vorschaubild: Fotos, Dokumente.\
  `src/components/files/FileTable`

```jsx
import TableSearchInput from 'src/components/table/TableSearchInput'
import TablePagination from 'src/components/table/TablePagination'
import { WIDE_ONLY } from 'src/components/table/narrow'
import { usePagination } from 'src/hooks/usePagination'
import { usePersistedState } from 'src/hooks/usePersistedState'

const [view, setView] = usePersistedState('my-project.valves', { search: '' })
const found = rows.filter((r) => r.name.toLowerCase().includes(view.search.toLowerCase()))
const list = usePagination(found)

<TableSearchInput value={view.search} onSearch={(search) => setView({ search })} />
<table className="table">
  <tbody>
    {list.pageItems.map((r) => (
      <tr key={r.id}>
        <td>{r.name}</td>
        <td className={WIDE_ONLY}>{r.place}</td>
      </tr>
    ))}
  </tbody>
</table>
<TablePagination {...list} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} />
```

## Hilfe, Assistent, Notizen

- **`HelpButton`**, **`helpFor`** - Das dezente „?“ mit einer Karte aus Ihrer Dokumentation.\
  `src/components/help/Help`
- **`AiButton`** - Ein Knopf, der den KI-Assistenten genau zu diesem Prozess oder Gerät öffnet.\
  `src/components/ai/AiButton`
- **`DayNotes`** - Notizen zum Tag: Feiertag, Wartung, geschlossener Raum.\
  `src/components/dayNotes/DayNotes`

## Hooks

- **`useProcessLiveState`** - Der aktuelle Zustand eines Prozesses: `status`, `metrics`, `messages`.\
  `src/api/useLiveProcess`
- **`useDeviceLiveState`** - Der aktuelle Wert eines Geräts, seine Betriebsart und Lesefehler.\
  `src/api/useLiveDevice`
- **`useCan`** - Was die angemeldete Person darf.\
  `src/access`
- **`usePersistedState`** - Filter und offener Reiter, im Browser gespeichert.\
  `src/hooks/usePersistedState`
- **`usePagination`** - Seiten für eine schon geladene Liste.\
  `src/hooks/usePagination`
- **`useServerPaginatedList`** - Seiten, die vom Server nachgeladen werden.\
  `src/hooks/useServerPaginatedList`
- **`useExpandableRows`** - Welche Zeilen aufgeklappt sind.\
  `src/hooks/useExpandableRows`
- **`useNow`** - Die aktuelle Zeit für „vor 5 Minuten“.\
  `src/hooks/useNow`

In `src/api/client` stehen die Anfragen an den Server: `api.listDevices()`, `api.sendProcessCommand()` und viele mehr. Für eine eigene Route Ihres Pakets gibt es dort `request('/my-route')`.

## Farben und Stil

Nehmen Sie die Farben aus den Variablen des Designs, dann stimmt auch die dunkle Ansicht von selbst:

```css
color: var(--cui-body-color);
background: var(--cui-card-bg);
border: 1px solid var(--cui-border-color);
```

Für Zustände gibt es `--cui-success`, `--cui-warning` und `--cui-danger`. Nutzen Sie sie nur dafür: Eine grüne Linie im Diagramm liest man leicht als „alles in Ordnung“.
