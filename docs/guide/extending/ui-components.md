---
title: "Ready UI components"
description: "The gauges, charts, tables, popups and hooks the interface already has: where they are, what they take, sample code."
order: 2
---

The interface is built from common parts, and your package can use all of them. A panel then looks like the rest of the system, follows the light and the dark theme and works on a phone, and you write only what is yours.

![Gauges with coloured zones and the day's charts - ready components](screen:resource-monitor-node)

## Where they are

In the core's repository, folder `apps/ui/src`. In your code the same path starts with `src/`:

```js
import ArcGauge from 'src/components/indicators/ArcGauge'
```

Nothing has to be installed: your `ui/` folder is built together with the core's interface. The general buttons, fields and dialogs come from [CoreUI for React](https://coreui.io/react/docs/getting-started/introduction/), package `@coreui/react`.

Each file begins with a comment: what the component does and what every parameter means. That comment is the most exact description, this page only shows what there is to choose from.

These are the interface's own files, not a separate library with a promise of its own. Before you move to a new version of the core, look through `CHANGELOG.md` and build your panels against it.

## Figures

- **`KeyValue`** - One figure with its unit: bold, aligned digits.\
  `src/components/KeyValue`
- **`StatTile`** - A small label with a figure under it.\
  `src/components/StatTile`
- **`SummaryLine`** - A line of figures and words: "84 % - 169 of 268 kWh".\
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

## Gauges and lamps

- **`ArcGauge`** - An arc with coloured zones and the thresholds named. The first choice for a panel.\
  `src/components/indicators/ArcGauge`
- **`RoundGauge`** - A round dial, drawn inside your own `<svg>`: takes `x`, `y`, `r`.\
  `src/components/indicators/RoundGauge`
- **`PrecisionRoundGauge`** - The same with a fine scale and a needle.\
  `src/components/indicators/PrecisionRoundGauge`
- **`StatusIndicator`** - A lamp: on or off, the colour is yours.\
  `src/components/indicators/StatusIndicator`
- **`PulseDot`** - A dot that blinks once per beat and stays dim when the beats stop.\
  `src/components/indicators/PulseDot`

```jsx
import ArcGauge from 'src/components/indicators/ArcGauge'

// a threshold left out is not drawn
const limits = { min: 0, max: 60, errLow: 10, warnLow: 15, warnHigh: 35, errHigh: 40 }

<div style={{ width: 190 }}>
  <ArcGauge value={33.7} limits={limits} unit="°C" decimals={1} label="Cabinet" />
</div>
```

`ArcGauge` takes the whole width of its box, so give the box a width.

## Charts

- **`SeriesChart`** - The day's lines of one or several series, with limits and the value under the pointer.\
  `src/components/charts/SeriesChart`
- **`useChartHover`**, **`HoverMarks`** - The same pointer for a chart you draw yourself.\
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

- A key is `process:<id>:<name>` for a series the process declared, `device:<id>` for a device's.
- An array inside `keys` puts several lines on one chart.
- Without `range` the axis fits the day's values. With it the axis stands still, which is right where the limits matter more than the shape of the line.
- No points yet? The process has to [declare the series](../process-code/#history-for-the-charts) first.

## Buttons, fields, choices

- **`Switch`** - A large on / off switch.\
  `src/components/Switch`
- **`NumericStepper`** - A number with plus and minus; hold the button and it runs on.\
  `src/views/devices/NumericStepper`
- **`IconButton`** - A button with an icon, the height of the fields beside it.\
  `src/components/IconButton`
- **`SearchChecklist`** - A long list of checkboxes with a search and "Selected only".\
  `src/components/SearchChecklist`
- **`useConfirmModal`** - "Are you sure?" before a dangerous action: returns a promise.\
  `src/hooks/useConfirmModal`

## Tabs and popups

- **`ViewTabs`**, **`useSavedTab`** - The tabs of a Dashboard component; the open one is remembered.\
  `src/components/ViewTabs`
- **`SubTabs`** - Small tabs inside a panel or a popup.\
  `src/components/SubTabs`
- **`UnitPopup`** - A machine's popup: status, charts, model, photo and map. The last three come from the node by themselves.\
  `src/components/nodeInfo/UnitPopup`

![A machine's popup: the readings, the day's charts and the tabs](screen:common-unit-popup)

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

## Tables

- **`TableSearchInput`** - A search field that waits until you stop typing.\
  `src/components/table/TableSearchInput`
- **`TablePagination`** - Pages and the number of rows.\
  `src/components/table/TablePagination`
- **`DateRangeFilter`** - From - to, date and time.\
  `src/components/table/DateRangeFilter`
- **`ResetFiltersButton`** - One button that clears all the filters.\
  `src/components/ResetFiltersButton`
- **`ExpandToggleButton`** - The arrow that opens a row.\
  `src/components/table/ExpandToggleButton`
- **`NarrowFields`**, **`WIDE_ONLY`** - Columns hidden on a phone, and the same values as lines under the row.\
  `src/components/table/narrow`
- **`FileTable`** - Files with thumbnails: photos, documents.\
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

## Help, the assistant, notes

- **`HelpButton`**, **`helpFor`** - The quiet "?" with a card from your documentation.\
  `src/components/help/Help`
- **`AiButton`** - A button that opens the AI assistant on this very process or device.\
  `src/components/ai/AiButton`
- **`DayNotes`** - Notes for the day: a holiday, maintenance, a closed room.\
  `src/components/dayNotes/DayNotes`

## Hooks

- **`useProcessLiveState`** - A process's live state: `status`, `metrics`, `messages`.\
  `src/api/useLiveProcess`
- **`useDeviceLiveState`** - One device's live value, its mode and read errors.\
  `src/api/useLiveDevice`
- **`useCan`** - What the signed-in person may do.\
  `src/access`
- **`usePersistedState`** - Filters and the open tab kept in the browser.\
  `src/hooks/usePersistedState`
- **`usePagination`** - Pages over a list already loaded.\
  `src/hooks/usePagination`
- **`useServerPaginatedList`** - Pages loaded from the server.\
  `src/hooks/useServerPaginatedList`
- **`useExpandableRows`** - Which rows are open.\
  `src/hooks/useExpandableRows`
- **`useNow`** - The current time for "5 minutes ago".\
  `src/hooks/useNow`

`src/api/client` holds the requests to the server: `api.listDevices()`, `api.sendProcessCommand()`. For a route of your own package there is `request('/my-route')` in the same file.

## Colours and styles

Take colours from the theme's variables, and the dark theme works by itself:

```css
color: var(--cui-body-color);
background: var(--cui-card-bg);
border: 1px solid var(--cui-border-color);
```

The states are `--cui-success`, `--cui-warning` and `--cui-danger`. Keep them for states only: a green line on a chart should not look like "all is well".
