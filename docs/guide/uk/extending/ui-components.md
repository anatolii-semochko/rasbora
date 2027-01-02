---
title: "Готові компоненти UI"
description: "Індикатори, графіки, таблиці, вікна й хуки, які інтерфейс уже має: де лежать, що приймають, взірці коду."
order: 2
---

Інтерфейс складено зі спільних деталей, і ваш пакет може брати їх усі. Тоді панель виглядає як решта системи, сама переходить на темну тему й працює на телефоні, а ви пишете лише своє.

![Індикатори з кольоровими зонами й графіки за день - готові компоненти](screen:resource-monitor-node)

## Де вони лежать

У репозиторії ядра, тека `apps/ui/src`. У вашому коді той самий шлях починається з `src/`:

```js
import ArcGauge from 'src/components/indicators/ArcGauge'
```

Встановлювати нічого не треба: ваша тека `ui/` збирається разом з інтерфейсом ядра. Звичайні кнопки, поля й діалоги беріть із [CoreUI for React](https://coreui.io/react/docs/getting-started/introduction/), пакет `@coreui/react`.

Кожен файл починається з коментаря: що робить компонент і що означає кожен параметр. Найточніший опис саме там, а ця сторінка показує, з чого вибирати.

Це файли самого інтерфейсу, а не окрема бібліотека зі сталим набором функцій. Перш ніж переходити на нову версію ядра, перегляньте `CHANGELOG.md` і зберіть із нею свої панелі.

## Числа

- **`KeyValue`** - Одне число з одиницею: жирне, цифри рівні за шириною.\
  `src/components/KeyValue`
- **`StatTile`** - Дрібний підпис, а під ним число.\
  `src/components/StatTile`
- **`SummaryLine`** - Рядок із чисел і слів: «84 % - 169 із 268 кВт·год».\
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

## Індикатори й лампочки

- **`ArcGauge`** - Дуга з кольоровими зонами й підписаними порогами. Для панелі беріть передусім її.\
  `src/components/indicators/ArcGauge`
- **`RoundGauge`** - Круглий циферблат усередині вашого `<svg>`: приймає `x`, `y`, `r`.\
  `src/components/indicators/RoundGauge`
- **`PrecisionRoundGauge`** - Такий самий, але з дрібною шкалою і стрілкою.\
  `src/components/indicators/PrecisionRoundGauge`
- **`StatusIndicator`** - Лампочка: світиться чи ні, колір ваш.\
  `src/components/indicators/StatusIndicator`
- **`PulseDot`** - Крапка, що блимає на кожен удар і тьмяніє, коли удари зникли.\
  `src/components/indicators/PulseDot`

```jsx
import ArcGauge from 'src/components/indicators/ArcGauge'

// a threshold left out is not drawn
const limits = { min: 0, max: 60, errLow: 10, warnLow: 15, warnHigh: 35, errHigh: 40 }

<div style={{ width: 190 }}>
  <ArcGauge value={33.7} limits={limits} unit="°C" decimals={1} label="Cabinet" />
</div>
```

`ArcGauge` займає всю ширину блока, тому ширину задайте блоку.

## Графіки

- **`SeriesChart`** - Лінії за день для одного чи кількох рядів: з межами й значенням під курсором.\
  `src/components/charts/SeriesChart`
- **`useChartHover`**, **`HoverMarks`** - Той самий курсор для графіка, який ви малюєте самі.\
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

- Ключ - це `process:<id>:<назва>` для ряду, який оголосив процес, і `device:<id>` для ряду пристрою.
- Масив усередині `keys` кладе кілька ліній на один графік.
- Без `range` вісь підлаштовується під значення дня. З ним вона стоїть на місці: так краще, коли межі важливіші за форму лінії.
- Точок немає? Процес спершу має [оголосити ряд](../process-code/#історія-для-графіків).

## Кнопки, поля, вибір

- **`Switch`** - Великий перемикач.\
  `src/components/Switch`
- **`NumericStepper`** - Число з плюсом і мінусом; тримаєте кнопку - біжить далі.\
  `src/views/devices/NumericStepper`
- **`IconButton`** - Кнопка зі значком, заввишки як сусідні поля.\
  `src/components/IconButton`
- **`SearchChecklist`** - Довгий список прапорців із пошуком і «Лише вибрані».\
  `src/components/SearchChecklist`
- **`useConfirmModal`** - «Ви впевнені?» перед небезпечною дією: повертає проміс.\
  `src/hooks/useConfirmModal`

## Вкладки й вікна

- **`ViewTabs`**, **`useSavedTab`** - Вкладки компонента Панелі; відкриту запам'ятовує.\
  `src/components/ViewTabs`
- **`SubTabs`** - Малі вкладки всередині панелі чи вікна.\
  `src/components/SubTabs`
- **`UnitPopup`** - Вікно машини: стан, графіки, модель, фото й карта. Останні три беруться з вузла самі.\
  `src/components/nodeInfo/UnitPopup`

![Вікно машини: показники, графіки за день і вкладки](screen:common-unit-popup)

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

## Таблиці

- **`TableSearchInput`** - Поле пошуку, яке чекає, доки ви допишете.\
  `src/components/table/TableSearchInput`
- **`TablePagination`** - Сторінки й кількість рядків.\
  `src/components/table/TablePagination`
- **`DateRangeFilter`** - Від - до, дата й час.\
  `src/components/table/DateRangeFilter`
- **`ResetFiltersButton`** - Одна кнопка, що скидає всі фільтри.\
  `src/components/ResetFiltersButton`
- **`ExpandToggleButton`** - Стрілка, яка розгортає рядок.\
  `src/components/table/ExpandToggleButton`
- **`NarrowFields`**, **`WIDE_ONLY`** - Стовпці, сховані на телефоні, і ті самі значення рядками під ним.\
  `src/components/table/narrow`
- **`FileTable`** - Файли з мініатюрами: фото, документи.\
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

## Довідка, асистент, нотатки

- **`HelpButton`**, **`helpFor`** - Тихий «?» із карткою з вашої документації.\
  `src/components/help/Help`
- **`AiButton`** - Кнопка, що відкриває ШІ-асистента саме на цьому процесі чи пристрої.\
  `src/components/ai/AiButton`
- **`DayNotes`** - Нотатки на день: свято, обслуговування, зачинена кімната.\
  `src/components/dayNotes/DayNotes`

## Хуки

- **`useProcessLiveState`** - Живий стан процесу: `status`, `metrics`, `messages`.\
  `src/api/useLiveProcess`
- **`useDeviceLiveState`** - Живе значення одного пристрою, його режим і помилки читання.\
  `src/api/useLiveDevice`
- **`useCan`** - Що дозволено людині, яка ввійшла.\
  `src/access`
- **`usePersistedState`** - Фільтри й відкрита вкладка, збережені в браузері.\
  `src/hooks/usePersistedState`
- **`usePagination`** - Сторінки для вже завантаженого списку.\
  `src/hooks/usePagination`
- **`useServerPaginatedList`** - Сторінки, які довантажуються із сервера.\
  `src/hooks/useServerPaginatedList`
- **`useExpandableRows`** - Які рядки розгорнуто.\
  `src/hooks/useExpandableRows`
- **`useNow`** - Поточний час для «5 хвилин тому».\
  `src/hooks/useNow`

У `src/api/client` зібрано запити до сервера: `api.listDevices()`, `api.sendProcessCommand()` та багато інших. Для власного маршруту пакета в тому ж файлі є `request('/my-route')`.

## Кольори й стилі

Беріть кольори зі змінних теми, і темна тема запрацює сама:

```css
color: var(--cui-body-color);
background: var(--cui-card-bg);
border: 1px solid var(--cui-border-color);
```

Для станів є `--cui-success`, `--cui-warning` і `--cui-danger`. Лишіть їх тільки для станів: зелену лінію на графіку легко прочитати як «усе гаразд».
