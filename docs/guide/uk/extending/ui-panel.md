---
title: "Власна панель"
description: "Один робочий пакет крок за кроком: живі значення, індикатор, графік, кнопка з підтвердженням, картка для Панелі."
order: 1
---

Процес і без панелі має рядок на сторінці «Процеси» та форму налаштувань. Панель варто писати тоді, коли людина має з одного погляду зрозуміти, що відбувається. Нижче цілий невеликий пакет: клапан тримає температуру. Скопіюйте його й змініть під себе.

![Готова панель: індикатор, задана температура, стан клапана, кнопка й графік за день](screen:extending-panel)

```
plugins/valve-control/
  process.ts        model.ts        model.test.ts
  api.ts
  ui/
    register.js     gauge.jsx
    ValvePanel.jsx  ValveAvatar.jsx
    locales/uk.json  de.json  es.json
```

Уся тека є в репозиторії ядра: `docs/examples/valve-control/`.

Процес і його налаштування описано на сторінці [Процес углиб](../process-code/).

## 1. Скажіть інтерфейсу про панель

`ui/register.js` збірка знаходить сама. Він каже, до якого виду процесу належить панель, і пропонує той самий вигляд Панелі:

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

Усе, що може додати пакет, приймають три реєстри:

- `processTypeRegistry` - панель процесу і власна форма налаштувань;
- `deviceTypeRegistry` - вигляд пристрою на сторінці «Пристрої» й у симуляторі;
- `dashboardRegistry` - компоненти й мініатюри для карток Панелі.

## 2. Напишіть панель

Компонент отримує `process`: його `id`, `name` і `config`. Живі значення дає `useProcessLiveState`. Доки не прийшло перше повідомлення, беріть ті, що завантажилися зі сторінкою.

Спільне для панелі й картки лежить в `ui/gauge.jsx`:

```jsx
import React from 'react'

export const limitsOf = ({ warnBelow }) => ({ min: 0, max: 40, warnLow: warnBelow })

// 24 x 24, strokes only: the gauge gives them the text's colour
export const thermometer = <path d="M14 13.5V5a2.5 2.5 0 0 0-5 0v8.5a4.5 4.5 0 1 0 5 0z" />
```

А ось сама панель, `ui/ValvePanel.jsx`:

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

На що тут зважати:

- **Панель ніколи не пише в пристрій.** Вона надсилає команду процесу, а вирішує процес. Тож обмеження, ручний режим і журнал діють і далі.
- **Кнопка залежить від прав.** `useCan` лише ховає її, а кожну команду сервер перевіряє ще раз.
- **Немає значення - це не нуль.** Без показника індикатор малює риску.

## 3. Мініатюра для картки

Панель масштабує картинку під блок, тому задайте їй сталий розмір:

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

## 4. Налаштування без жодного рядка React

Додайте в схему налаштувань `"x-ui": "form"`, і форма у вікні процесу намалюється за нею: підписи, межі, типові значення. Приклад - в [`api.ts`](../process-code/#налаштування-з-перевіркою).

Власна форма потрібна лише там, де поля залежать одне від одного. Її реєструє `registerSettingsSection`; короткий приклад у ядрі - `ResourceMonitorSettingsSection.jsx`.

## 5. Перекладіть слова

```js
import { packageT } from 'src/i18n'
const t = packageT('valve-control') // the package's folder name
```

Ключем є англійський текст. Переклади лежать в `ui/locales/`, а скрипти, що їх збирають, описано [тут](../#переклади). Слово, якого немає у вашому файлі, інтерфейс шукає в ядрі. Якщо там воно може означати інше, візьміть довшу фразу.

## 6. Подивіться

```
docker compose build ui && docker compose up -d ui
```

Відкрийте **Процеси** й розгорніть рядок. Щоб винести вигляд на Панель: **Сервіс - Конфігурація - Панель**, нова картка, компонент «Valve control».

Панель порожня? Спершу гляньте в консоль браузера, а тоді перевірте, чи вид у `register.js` той самий, що й у `process.ts`.
