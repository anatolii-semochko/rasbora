---
title: "A process in depth"
description: "Commands from a button, reactions to an event, history, messages, heavy calculations and tests - with working code."
order: 3
---

A process is a function the orchestrator calls when its turn comes. Here is one that keeps a temperature with a valve. It has everything a real process usually needs, and a [panel](../ui-panel/) goes with it.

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

Nothing is imported from the core: all it needs comes in the second argument. TypeScript runs as it is, with no build step. After a change restart the orchestrator: `docker compose restart orchestrator`.

## What to keep in mind

- **The state lives in memory** and is gone after a restart. The valve simply starts from "closed". What must survive a restart goes into the settings or a table of your own.
- **One copy, many processes.** One function serves every process of its kind, so keep the state by `process.id`.
- **Never count ticks.** The tick may be 0.5 or 5 seconds. Count time with `Date.now()`.
- **Repeat the command calmly.** `setDeviceAuto` does not send a value that has not changed.

## Commands from a button

`api.sendProcessCommand(id, action, params)` puts a command into the process's queue, and the process finds it in `process.commands` at its next turn. Check the parameters here: a command can come from a person, a program or the assistant. `completeCommand` closes it. Without that it comes again at every turn.

## React at once, not at the next turn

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

`onDeviceEvent` is called for every new value of every device, usually in under a tenth of a second, so leave at once if the device is not yours. The regular turn and the event never run at the same time for one process.

This is fast for a lamp, not for safety. What protects people or equipment [belongs in the node](../../platform/processes/#how-often-the-processes-work-the-tick).

## Messages

`syncMessages` takes the full list of what is wrong right now. A message that is no longer in the list is closed by itself, so there is no separate "all clear". The `code` tells one problem from another; the text may change.

`setWarning` and `setCritical` set the process's colour. `wem` keeps the template, and each person reads the message in their own language.

## History for the charts

`declareSeries` tells the system which of the published values to keep. `periodS` is the step: a point is the mean over it. For a state such as open / closed, `mode: "change"` writes only the changes. A person can change all this later in the settings, and your code will not overwrite it.

The names are the same as in `setMetrics`. In a chart the series is called `process:<id>:<name>`.

## Settings with a check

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

The server checks every change against this schema, whoever makes it. `"x-ui": "form"` also draws the form. Give a new field a default in the process too: settings saved earlier do not have it.

## Heavy calculations and reference data

```ts
// plan.ts: export function plan(input) { ... } - no imports of the process, plain data in and out
const planFile = new URL("./plan.ts", import.meta.url).href;
const result = await compute(planFile, "plan", [input]);

// read once, kept until the table changes
const nodes = await cachedRead("valve:nodes", ["nodes"], () => apiClient.request("/nodes"));
```

`compute` and `cachedRead` come in the same second argument. All the processes share one thread, so a calculation that takes tens of milliseconds belongs in `compute`: it runs in a separate one.

## Tests

Keep the decision apart from the reading and writing, and it is tested in a second, without any equipment:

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

Then try the whole process on virtual devices: switch the node to simulation and move the value by hand.

## The full list

- What a process gets: `ProcessPluginContext` in `apps/orchestrator/src/processPlugins.ts`, the methods - `apiClient.ts` beside it.
- What `api.ts` gets: `ApiPluginContext` in `apps/api/src/apiPlugins.ts` - routes, tables, tools for the assistant.
- Real examples: `devices/processes/` in the core. Begin with `weather-control`, then `heating-control`.
