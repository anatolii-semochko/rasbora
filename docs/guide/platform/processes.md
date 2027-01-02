---
title: "Processes"
description: "The processes - running, stopping, their panels, groups and settings."
order: 3
---

![The Processes page](screen:processes)

Every process with its kind, state and warnings. The tabs: **All**,
**Controllable** (started and stopped by people), **Permanent** (always
running - the system's own), **Dashboard** (the processes' summaries) and
**Settings**.

- **The row** - expand it for the process's panel (its scene, controls and
  figures); start, stop, simulate.
- **Settings** - each kind's settings, checked against its schema; a change
  made by someone else in the meantime is refused, not overwritten.
- **Groups** - process groups and tab groups.

![A process expanded - its panel](screen:processes-expanded)

## How often the processes work: the tick

Every process gets its turn once per tick. The tick is one second unless the
server's `.env` says otherwise:

```
ORCHESTRATOR_TICK_INTERVAL_MS=1000
```

- **500 to 5000** ms, one value for the whole system; a value outside is taken
  as the nearest limit. After a change restart the orchestrator and the API.
- **Shorter** (500) - alarms and commands come sooner, the computer works
  more (the demo: about a sixth; a Raspberry Pi 4 - 40 % of its processor
  instead of 28 %, no tick skipped). The orchestrator writes "tick load" to its log every 60 ticks:
  the average tick should stay well under the tick itself and `skippedTicks` near 0.
- **Longer** (2000 - 5000) - slow processes, old equipment, very many devices, a
  weak computer. Alarms come later too, and "ticks" in the heartbeat thresholds
  become longer.
- One slow process is no reason to slow the system down: a kind can have an
  interval of its own.
- A loop that needs milliseconds belongs in a node, a PLC or a service of its own.

## A process's settings popup

The first button on a process's row opens its settings - one popup for
everything about it, saved together:

- **Tabs** - the tabs (tab groups) of this page the process shows in;
- **Message Casting Groups** - the groups its warnings and errors go to (who
  hears them, how they beep - the Settings tab below);
- **Acts as** (the people's administrator only) - a person the process works
  for: what it does "as the person" gets that person's rights and their name in
  the logs (e.g. a maintenance process doing a technician's work); **No one** -
  the process acts as itself;
- **its own block** - what the kind adds: a module's working settings (the
  energy field's groups, units and strategy, a heating system's heat pumps,
  tanks and rooms, the weather's place and forecast), each checked against the
  kind's schema (see the module's page); a small kind's own (e.g. which
  annunciator slot shows which message).

An aquarium keeps its settings in its own **Service** popup on the Dashboard
(the tank's card -> Service).

![The processes' settings](screen:processes-settings)

The system's settings live here too: message levels (beeps, repeats), message
groups and signal timing, heartbeat thresholds, data logging.

## The resource monitor

The **Resource Monitor** process watches the computer Rasbora runs on: processor, memory, disk, temperature. Its panel opens on the Dashboard (**System**) and in its own row here.

![The resource monitor: the computer and its control node](screen:resource-monitor)

- **The gauge** - the value now. The thin ring around it shows the zones: green - fine, yellow - a warning, red - an error.
- **The chart** - the day so far, with the same limits as dashed lines. Point at the line for the exact value.
- **The control node** - with a control board in the cabinet, its readings join in: the cabinet's temperature and humidity, the 5 V supply, the fan. Their limits are set in the **Control Node** process.

The computer's limits are in the process's settings, tab **Configuration**. There you also set how long a value must stay over its limit before a message comes: one short peak is not a problem yet.

![The limits in the process's settings](screen:resource-monitor-settings)
