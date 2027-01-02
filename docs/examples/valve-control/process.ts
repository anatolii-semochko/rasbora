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
