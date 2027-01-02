---
title: "Un proceso a fondo"
description: "Comandos desde un botón, reacción a un evento, historial, mensajes, cálculos pesados y pruebas, con código que funciona."
order: 3
---

Un proceso es una función que el orquestador llama cuando le toca. Este mantiene una temperatura con una válvula. Tiene todo lo que suele necesitar uno real, y su [panel](../ui-panel/) está en otra página.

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

Del núcleo no se importa nada: todo lo necesario llega en el segundo argumento. TypeScript funciona tal cual, sin compilar. Después de un cambio, reinicie el orquestador: `docker compose restart orchestrator`.

## Qué conviene recordar

- **El estado vive en la memoria** y desaparece al reiniciar. La válvula simplemente empieza en «cerrada». Lo que deba sobrevivir a un reinicio va en los ajustes o en una tabla propia.
- **Un código, muchos procesos.** La misma función atiende a todos los procesos de su tipo; guarde el estado por `process.id`.
- **No cuente ciclos.** Un ciclo puede durar 0,5 o 5 segundos. Mida el tiempo con `Date.now()`.
- **Repetir la orden no molesta.** `setDeviceAuto` no envía un valor que no ha cambiado.

## Comandos desde un botón

`api.sendProcessCommand(id, action, params)` pone un comando en la cola del proceso, que lo encuentra en `process.commands` en su siguiente turno. Compruebe aquí los parámetros: el comando puede venir de una persona, de un programa o del asistente. `completeCommand` lo cierra. Si falta, volverá en cada turno.

## Reaccionar al momento, no en el siguiente turno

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

`onDeviceEvent` se llama con cada valor nuevo de cada dispositivo, normalmente en menos de una décima de segundo. Salga enseguida si el dispositivo no es el suyo. En un mismo proceso, el turno y el evento nunca se ejecutan a la vez.

Para una lámpara es rápido; para la seguridad, no. Lo que protege a las personas o a los equipos [debe estar en el nodo](../../platform/processes/#cada-cuánto-trabajan-los-procesos-el-ciclo).

## Mensajes

`syncMessages` recibe la lista completa de lo que va mal ahora mismo. El mensaje que ya no figura en ella se cierra solo, así que no hace falta un aviso de «todo resuelto». El `code` distingue un problema de otro; el texto puede cambiar.

`setWarning` y `setCritical` dan el color del proceso. `wem` guarda la plantilla, y cada persona lee el mensaje en su idioma.

## Historial para los gráficos

`declareSeries` dice al sistema cuáles de los valores publicados debe guardar. `periodS` es el paso: cada punto es la media de ese tiempo. Para un estado como abierta / cerrada sirve `mode: "change"`: solo se guardan los cambios. Todo esto se puede modificar después en los ajustes, y su código no lo sobrescribirá.

Los nombres son los mismos que en `setMetrics`. En un gráfico, la serie se llama `process:<id>:<nombre>`.

## Ajustes con comprobación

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

Con este esquema el servidor comprueba cada cambio, venga de quien venga. `"x-ui": "form"` además dibuja el formulario. Dé a un campo nuevo un valor por defecto también en el proceso: los ajustes guardados antes no lo tienen.

## Cálculos pesados y datos de referencia

```ts
// plan.ts: export function plan(input) { ... } - no imports of the process, plain data in and out
const planFile = new URL("./plan.ts", import.meta.url).href;
const result = await compute(planFile, "plan", [input]);

// read once, kept until the table changes
const nodes = await cachedRead("valve:nodes", ["nodes"], () => apiClient.request("/nodes"));
```

`compute` y `cachedRead` llegan en el mismo segundo argumento. Todos los procesos comparten un hilo, así que un cálculo de decenas de milisegundos debe ir en `compute`: se ejecuta en otro.

## Pruebas

Separe la decisión de la lectura y la escritura, y podrá probarla en un segundo, sin ningún equipo:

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

Después pruebe el proceso entero con dispositivos virtuales: pase el nodo a simulación y cambie el valor a mano.

## La lista completa

- Lo que recibe un proceso: `ProcessPluginContext` en `apps/orchestrator/src/processPlugins.ts`; los métodos están al lado, en `apiClient.ts`.
- Lo que recibe `api.ts`: `ApiPluginContext` en `apps/api/src/apiPlugins.ts` - rutas, tablas y herramientas para el asistente.
- Ejemplos reales: `devices/processes/` en el núcleo. Empiece por `weather-control` y siga con `heating-control`.
