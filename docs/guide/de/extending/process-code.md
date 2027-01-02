---
title: "Ein Prozess im Detail"
description: "Befehle per Knopf, Reaktion auf ein Ereignis, Verlauf, Meldungen, schwere Berechnungen und Tests - mit funktionierendem Code."
order: 3
---

Ein Prozess ist eine Funktion, die der Orchestrator aufruft, wenn sie an der Reihe ist. Dieser hier hält mit einem Ventil eine Temperatur. Er enthält alles, was ein echter Prozess gewöhnlich braucht; das passende [Panel](../ui-panel/) hat eine eigene Seite.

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

Aus dem Kern wird nichts importiert: Alles Nötige kommt im zweiten Argument. TypeScript läuft, wie es ist, ohne Build. Starten Sie nach einer Änderung den Orchestrator neu: `docker compose restart orchestrator`.

## Was Sie im Kopf behalten sollten

- **Der Zustand liegt im Arbeitsspeicher** und ist nach einem Neustart weg. Das Ventil beginnt dann einfach mit „zu“. Was einen Neustart überleben muss, gehört in die Einstellungen oder in eine eigene Tabelle.
- **Ein Code, viele Prozesse.** Dieselbe Funktion bedient alle Prozesse ihrer Art. Führen Sie den Zustand deshalb nach `process.id`.
- **Zählen Sie keine Takte.** Ein Takt kann 0,5 oder 5 Sekunden dauern. Messen Sie Zeit mit `Date.now()`.
- **Wiederholen schadet nicht.** `setDeviceAuto` sendet keinen Wert, der sich nicht geändert hat.

## Befehle per Knopf

`api.sendProcessCommand(id, action, params)` legt einen Befehl in die Warteschlange des Prozesses. Beim nächsten Durchgang steht er in `process.commands`. Prüfen Sie die Parameter hier: Ein Befehl kann von einer Person, einem Programm oder dem Assistenten kommen. `completeCommand` schließt ihn ab. Sonst kommt er bei jedem Durchgang wieder.

## Sofort reagieren, nicht erst beim nächsten Durchgang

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

`onDeviceEvent` wird bei jedem neuen Wert jedes Geräts aufgerufen, meist in weniger als einer Zehntelsekunde. Kehren Sie also sofort zurück, wenn es nicht Ihr Gerät ist. Durchgang und Ereignis laufen bei einem Prozess nie gleichzeitig.

Für eine Lampe ist das schnell, für die Sicherheit nicht. Was Menschen oder Anlagen schützt, [gehört in den Knoten](../../platform/processes/#wie-oft-die-prozesse-arbeiten-der-takt).

## Meldungen

`syncMessages` bekommt die vollständige Liste dessen, was gerade nicht stimmt. Steht eine Meldung nicht mehr darin, schließt sie sich von selbst; eine eigene Entwarnung ist nicht nötig. Der `code` unterscheidet die Probleme, der Text darf sich ändern.

`setWarning` und `setCritical` bestimmen die Farbe des Prozesses. `wem` bewahrt die Vorlage auf, und jeder liest die Meldung in seiner Sprache.

## Verlauf für die Diagramme

`declareSeries` sagt dem System, welche der veröffentlichten Werte es aufheben soll. `periodS` ist der Schritt: Ein Punkt ist der Mittelwert darüber. Für einen Zustand wie offen / zu passt `mode: "change"`: Gespeichert werden nur die Wechsel. All das lässt sich später in den Einstellungen ändern, und Ihr Code überschreibt es nicht.

Die Namen sind dieselben wie in `setMetrics`. Im Diagramm heißt die Reihe `process:<id>:<Name>`.

## Einstellungen mit Prüfung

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

Nach diesem Schema prüft der Server jede Änderung, egal von wem sie kommt. `"x-ui": "form"` zeichnet außerdem das Formular. Geben Sie einem neuen Feld auch im Prozess einen Vorgabewert: In früher gespeicherten Einstellungen fehlt es.

## Schwere Berechnungen und Stammdaten

```ts
// plan.ts: export function plan(input) { ... } - no imports of the process, plain data in and out
const planFile = new URL("./plan.ts", import.meta.url).href;
const result = await compute(planFile, "plan", [input]);

// read once, kept until the table changes
const nodes = await cachedRead("valve:nodes", ["nodes"], () => apiClient.request("/nodes"));
```

`compute` und `cachedRead` kommen im selben zweiten Argument. Alle Prozesse teilen sich einen Thread. Eine Berechnung von einigen zehn Millisekunden gehört deshalb in `compute`: Sie läuft dann in einem eigenen.

## Tests

Trennen Sie die Entscheidung vom Lesen und Schreiben, dann ist sie in einer Sekunde geprüft, ganz ohne Geräte:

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

Probieren Sie danach den ganzen Prozess an virtuellen Geräten: Schalten Sie den Knoten auf Simulation und ändern Sie den Wert von Hand.

## Die vollständige Liste

- Was ein Prozess bekommt: `ProcessPluginContext` in `apps/orchestrator/src/processPlugins.ts`, die Methoden stehen daneben in `apiClient.ts`.
- Was `api.ts` bekommt: `ApiPluginContext` in `apps/api/src/apiPlugins.ts` - Routen, Tabellen, Werkzeuge für den Assistenten.
- Echte Beispiele: `devices/processes/` im Kern. Beginnen Sie mit `weather-control`, danach `heating-control`.
