---
title: "Componentes de UI listos"
description: "Indicadores, gráficos, tablas, ventanas y hooks que la interfaz ya tiene: dónde están, qué reciben y ejemplos de código."
order: 2
---

La interfaz está hecha de piezas comunes, y su paquete puede usarlas todas. Así el panel se parece al resto del sistema, sigue el tema claro y el oscuro y funciona en el teléfono. Usted escribe solo lo suyo.

![Indicadores con zonas de color y gráficos del día: componentes listos](screen:resource-monitor-node)

## Dónde están

En el repositorio del núcleo, carpeta `apps/ui/src`. En su código, la misma ruta empieza por `src/`:

```js
import ArcGauge from 'src/components/indicators/ArcGauge'
```

No hay que instalar nada: su carpeta `ui/` se compila junto con la interfaz del núcleo. Los botones, campos y diálogos corrientes vienen de [CoreUI for React](https://coreui.io/react/docs/getting-started/introduction/), paquete `@coreui/react`.

Cada archivo empieza con un comentario: qué hace el componente y qué significa cada parámetro. No hay descripción más exacta; esta página solo muestra entre qué puede elegir.

Son archivos de la propia interfaz, no una biblioteca aparte con una API fija. Antes de pasar a una versión nueva del núcleo, lea `CHANGELOG.md` y compile sus paneles con ella.

## Cifras

- **`KeyValue`** - Una cifra con su unidad: en negrita y con dígitos del mismo ancho.\
  `src/components/KeyValue`
- **`StatTile`** - Una etiqueta pequeña con la cifra debajo.\
  `src/components/StatTile`
- **`SummaryLine`** - Una línea de cifras y palabras: «84 % - 169 de 268 kWh».\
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

## Indicadores y lámparas

- **`ArcGauge`** - Un arco con zonas de color y los límites rotulados. La primera opción para un panel.\
  `src/components/indicators/ArcGauge`
- **`RoundGauge`** - Una esfera redonda dentro de su propio `<svg>`: recibe `x`, `y`, `r`.\
  `src/components/indicators/RoundGauge`
- **`PrecisionRoundGauge`** - Lo mismo, con escala fina y aguja.\
  `src/components/indicators/PrecisionRoundGauge`
- **`StatusIndicator`** - Una lámpara: encendida o apagada, del color que usted elija.\
  `src/components/indicators/StatusIndicator`
- **`PulseDot`** - Un punto que parpadea con cada latido y se queda tenue cuando cesan.\
  `src/components/indicators/PulseDot`

```jsx
import ArcGauge from 'src/components/indicators/ArcGauge'

// a threshold left out is not drawn
const limits = { min: 0, max: 60, errLow: 10, warnLow: 15, warnHigh: 35, errHigh: 40 }

<div style={{ width: 190 }}>
  <ArcGauge value={33.7} limits={limits} unit="°C" decimals={1} label="Cabinet" />
</div>
```

`ArcGauge` ocupa todo el ancho de su caja, así que dele un ancho a la caja.

## Gráficos

- **`SeriesChart`** - Las líneas del día de una o varias series, con límites y el valor bajo el cursor.\
  `src/components/charts/SeriesChart`
- **`useChartHover`**, **`HoverMarks`** - El mismo cursor para un gráfico que dibuje usted.\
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

- La clave es `process:<id>:<nombre>` para una serie que declaró el proceso y `device:<id>` para la de un dispositivo.
- Un array dentro de `keys` pone varias líneas en un mismo gráfico.
- Sin `range`, el eje se ajusta a los valores del día. Con `range` queda fijo: mejor cuando los límites importan más que la forma de la línea.
- ¿Aún no hay puntos? Primero el proceso tiene que [declarar la serie](../process-code/#historial-para-los-gráficos).

## Botones, campos y selección

- **`Switch`** - Un interruptor grande.\
  `src/components/Switch`
- **`NumericStepper`** - Un número con más y menos; si mantiene el botón pulsado, sigue avanzando.\
  `src/views/devices/NumericStepper`
- **`IconButton`** - Un botón con icono, de la altura de los campos vecinos.\
  `src/components/IconButton`
- **`SearchChecklist`** - Una lista larga de casillas con búsqueda y «Solo los seleccionados».\
  `src/components/SearchChecklist`
- **`useConfirmModal`** - «¿Está seguro?» antes de una acción delicada: devuelve una promesa.\
  `src/hooks/useConfirmModal`

## Pestañas y ventanas

- **`ViewTabs`**, **`useSavedTab`** - Las pestañas de un componente del Panel; recuerda la que estaba abierta.\
  `src/components/ViewTabs`
- **`SubTabs`** - Pestañas pequeñas dentro de un panel o una ventana.\
  `src/components/SubTabs`
- **`UnitPopup`** - La ventana de una máquina: estado, gráficos, modelo, foto y mapa. Los tres últimos salen solos del nodo.\
  `src/components/nodeInfo/UnitPopup`

![La ventana de una máquina: lecturas, gráficos del día y pestañas](screen:common-unit-popup)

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

## Tablas

- **`TableSearchInput`** - Un campo de búsqueda que espera a que termine de escribir.\
  `src/components/table/TableSearchInput`
- **`TablePagination`** - Páginas y número de filas.\
  `src/components/table/TablePagination`
- **`DateRangeFilter`** - Desde - hasta, con fecha y hora.\
  `src/components/table/DateRangeFilter`
- **`ResetFiltersButton`** - Un botón que quita todos los filtros.\
  `src/components/ResetFiltersButton`
- **`ExpandToggleButton`** - La flecha que despliega una fila.\
  `src/components/table/ExpandToggleButton`
- **`NarrowFields`**, **`WIDE_ONLY`** - Columnas ocultas en el teléfono y los mismos valores en líneas debajo.\
  `src/components/table/narrow`
- **`FileTable`** - Archivos con miniatura: fotos, documentos.\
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

## Ayuda, asistente y notas

- **`HelpButton`**, **`helpFor`** - El discreto «?» con una ficha de su documentación.\
  `src/components/help/Help`
- **`AiButton`** - Un botón que abre el asistente de IA justo en este proceso o dispositivo.\
  `src/components/ai/AiButton`
- **`DayNotes`** - Notas del día: festivo, mantenimiento, sala cerrada.\
  `src/components/dayNotes/DayNotes`

## Hooks

- **`useProcessLiveState`** - El estado en vivo de un proceso: `status`, `metrics`, `messages`.\
  `src/api/useLiveProcess`
- **`useDeviceLiveState`** - El valor en vivo de un dispositivo, su modo y los errores de lectura.\
  `src/api/useLiveDevice`
- **`useCan`** - Qué puede hacer la persona que ha iniciado sesión.\
  `src/access`
- **`usePersistedState`** - Filtros y pestaña abierta guardados en el navegador.\
  `src/hooks/usePersistedState`
- **`usePagination`** - Páginas de una lista ya cargada.\
  `src/hooks/usePagination`
- **`useServerPaginatedList`** - Páginas que se piden al servidor.\
  `src/hooks/useServerPaginatedList`
- **`useExpandableRows`** - Qué filas están desplegadas.\
  `src/hooks/useExpandableRows`
- **`useNow`** - La hora actual para «hace 5 minutos».\
  `src/hooks/useNow`

En `src/api/client` están las peticiones al servidor: `api.listDevices()`, `api.sendProcessCommand()` y muchas más. Para una ruta propia de su paquete, el mismo archivo ofrece `request('/my-route')`.

## Colores y estilo

Tome los colores de las variables del tema y el modo oscuro funcionará solo:

```css
color: var(--cui-body-color);
background: var(--cui-card-bg);
border: 1px solid var(--cui-border-color);
```

Para los estados están `--cui-success`, `--cui-warning` y `--cui-danger`. Resérvelos para eso: una línea verde en un gráfico se lee fácilmente como «todo va bien».
