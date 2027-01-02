---
title: "Процес углиб"
description: "Команди з кнопки, реакція на подію, історія, повідомлення, важкі розрахунки й тести - з робочим кодом."
order: 3
---

Процес - це функція, яку оркестратор викликає, коли надходить її черга. Ось процес, що тримає температуру клапаном. У ньому є все, що зазвичай потрібно справжньому, а [панель](../ui-panel/) до нього описано окремо.

```ts
import { valveOpen } from "./model.ts";

const SERIES = [
  { valueKey: "temperature", name: "Temperature", unit: "°C", periodS: 60 },
  { valueKey: "open", name: "Valve", kind: "state", mode: "change" },
];

export default function (register, { apiClient, wem }) {
  const state = new Map(); // process id -> { open, holdUntil, declared }

  register("valve-control", async (process) => {
    const { sensorId, valveId, target, band = 0.5, warnBelow } = process.config;
    const s = state.get(process.id) ?? { open: false, holdUntil: 0, declared: false };
    state.set(process.id, s);

    if (!s.declared) {
      await apiClient.declareSeries(process.id, SERIES);
      s.declared = true;
    }

    // the panel's button: { action: "open", params: { minutes } }
    for (const cmd of process.commands ?? []) {
      const minutes = Number(cmd.params?.minutes);
      const ok = cmd.action === "open" && minutes > 0 && minutes <= 60;
      if (ok) s.holdUntil = Date.now() + minutes * 60_000;
      await apiClient.completeCommand(process.id, cmd.id, ok ? { ok } : { ok, error: "open needs 1-60 minutes" });
    }

    const { values } = await apiClient.getDeviceValues([sensorId]);
    const reading = values?.[sensorId];
    const t = reading && reading.source !== "error" && reading.value != null ? Number(reading.value) : NaN;
    const lost = !Number.isFinite(t);
    const cold = !lost && warnBelow !== undefined && t < warnBelow;

    await apiClient.setWarning(process.id, lost || cold);
    await apiClient.syncMessages(process.id, "warning", [
      ...(lost ? [{ code: "no_reading", level: 1, ...wem("No temperature reading") }] : []),
      ...(cold ? [{ code: "cold", level: 1, ...wem("{{t}} °C - colder than {{min}} °C", { t, min: warnBelow }) }] : []),
    ]);
    if (lost) return; // no data - no action

    s.open = Date.now() < s.holdUntil || valveOpen(t, target, band, s.open);
    await apiClient.setDeviceAuto(valveId, s.open);
    await apiClient.setMetrics(process.id, { temperature: t, open: s.open ? 1 : 0 });
  }, { intervalMs: 5000 });
}
```

З ядра нічого не імпортують: усе потрібне приходить другим аргументом. TypeScript працює як є, без збірки. Після зміни перезапустіть оркестратор: `docker compose restart orchestrator`.

## Що пам'ятати

- **Стан живе в пам'яті** й після перезапуску зникає. Клапан просто починає із «закрито». Те, що має пережити перезапуск, зберігайте в налаштуваннях або у власній таблиці.
- **Код один, процесів багато.** Та сама функція обслуговує всі процеси свого виду, тож стан тримайте за `process.id`.
- **Не рахуйте такти.** Такт може тривати і 0,5, і 5 секунд. Час рахуйте через `Date.now()`.
- **Повторювати команду можна.** `setDeviceAuto` не надсилає значення, яке не змінилося.

## Команди з кнопки

`api.sendProcessCommand(id, action, params)` кладе команду в чергу процесу, і на наступному ході він бачить її в `process.commands`. Параметри перевіряйте тут: команду може дати людина, програма чи асистент. `completeCommand` закриває команду. Без цього вона приходитиме щоразу.

## Реагувати одразу, а не на наступному ході

```ts
export default function (register, { apiClient }) {
  register("door-light", everyTick, {
    intervalMs: 5000,
    onDeviceEvent: async (process, event) => {
      const { doorId, lightId } = process.config;
      if (event.deviceId !== doorId) return;
      await apiClient.setDeviceAuto(lightId, event.value === true);
    },
  });
}
```

`onDeviceEvent` викликається на кожне нове значення кожного пристрою, зазвичай менш ніж за десяту частку секунди. Тому, якщо пристрій не ваш, одразу виходьте. Звичайний хід і подія для одного процесу ніколи не йдуть одночасно.

Для лампи це швидко, для безпеки - ні. Те, що захищає людей чи обладнання, [має працювати у вузлі](../../platform/processes/#як-часто-працюють-процеси-такт).

## Повідомлення

`syncMessages` приймає повний перелік того, що не гаразд саме зараз. Повідомлення, якого в переліку вже немає, закриється саме, тож окремого «відбою» не потрібно. Проблеми розрізняють за `code`, а текст може мінятися.

`setWarning` і `setCritical` задають колір процесу. `wem` зберігає шаблон, і кожен читає повідомлення своєю мовою.

## Історія для графіків

`declareSeries` каже системі, які з опублікованих значень зберігати. `periodS` - це крок: точка дорівнює середньому за нього. Для стану на зразок «відкрито / закрито» підходить `mode: "change"`: записуються лише зміни. Усе це людина може потім змінити в налаштуваннях, і ваш код її вибору не зітре.

Назви ті самі, що в `setMetrics`. На графіку ряд зветься `process:<id>:<назва>`.

## Налаштування з перевіркою

```ts
const SCHEMA = {
  type: "object",
  "x-ui": "form",
  required: ["sensorId", "valveId", "target", "band"],
  properties: {
    sensorId: { title: "Temperature sensor, id", type: "integer" },
    valveId: { title: "Valve, id", type: "integer" },
    target: { title: "Target, °C", type: "number", minimum: 5, maximum: 30 },
    band: { title: "Band, °C", type: "number", minimum: 0.1, maximum: 3, default: 0.5 },
    warnBelow: { title: "Warning below, °C", type: "number" },
  },
};

export default async function (app, { registerConfigSchema }) {
  registerConfigSchema("valve-control", SCHEMA);
}
```

За цією схемою сервер перевіряє кожну зміну, хто б її не робив. `"x-ui": "form"` ще й малює форму. Для нового поля задайте типове значення і в самому процесі: у налаштуваннях, збережених раніше, його немає.

## Важкі розрахунки й довідкові дані

```ts
// plan.ts: export function plan(input) { ... } - no imports of the process, plain data in and out
const planFile = new URL("./plan.ts", import.meta.url).href;
const result = await compute(planFile, "plan", [input]);

// read once, kept until the table changes
const nodes = await cachedRead("valve:nodes", ["nodes"], () => apiClient.request("/nodes"));
```

`compute` і `cachedRead` приходять у тому ж другому аргументі. Усі процеси ділять один потік, тому розрахунок на десятки мілісекунд віддайте в `compute`: він виконається в окремому.

## Тести

Відокремте рішення від читання й запису, і його можна перевірити за секунду, без жодного обладнання:

```ts
/** Whether the valve is open: below the band - open, above it - closed, inside - as it was. */
export function valveOpen(t: number, target: number, band: number, open: boolean): boolean {
  if (t < target - band) return true;
  if (t > target + band) return false;
  return open;
}
```

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { valveOpen } from "./model.ts";

test("the valve keeps its state inside the band", () => {
  assert.equal(valveOpen(20.4, 21, 0.5, false), true);
  assert.equal(valveOpen(21.2, 21, 0.5, true), true);
  assert.equal(valveOpen(21.6, 21, 0.5, true), false);
});
```

```
docker compose exec orchestrator node --test /workspace/plugins/valve-control/model.test.ts
```

Потім випробуйте весь процес на віртуальних пристроях: перемкніть вузол на симуляцію й міняйте значення вручну.

## Повний перелік

- Що отримує процес: `ProcessPluginContext` в `apps/orchestrator/src/processPlugins.ts`, самі методи - поруч, у `apiClient.ts`.
- Що отримує `api.ts`: `ApiPluginContext` в `apps/api/src/apiPlugins.ts` - маршрути, таблиці, інструменти для асистента.
- Справжні приклади: `devices/processes/` у ядрі. Почніть із `weather-control`, далі `heating-control`.
