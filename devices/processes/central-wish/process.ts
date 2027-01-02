/**
 * "central-wish" process kind (CORE Library package): this system as a segment under a central one (site:
 * /architectures/reliability/). The centre writes a value to a device that is a writable tag of the Modbus TCP / OPC UA
 * server here; this process makes it a setting of another process (wish.ts):
 *  - within `min` / `max`; outside - the nearest limit and a warning;
 *  - the centre is heard by its requests (the server process's `lastRequestAt` - something there has to read a tag). Silent - its last
 *    wish holds for `holdMin`, then the site's `own` value;
 *  - a setting is written once per new value: what a person changes here afterwards stays until the next wish.
 */
import { wem } from "../../lib/wem.ts";
import { DEFAULTS, patchOf, sourceOf, valueOf, type Wish } from "./wish.ts";

interface Config {
  serverProcessId?: number;
  silentAfterS?: number;
  holdMin?: number;
  wishes?: Wish[];
}

const time = (at: unknown) => (typeof at === "string" && Number.isFinite(Date.parse(at)) ? Date.parse(at) : null);

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a Library package is loaded at run time by the orchestrator and imports nothing from it
export default function registerCentralWish(register: any, { apiClient, logger, tickProcesses }: any): void {
  register("central-wish", async (process: any) => {
    const now = Date.now();
    const config: Config = process.config ?? {};
    const wishes = config.wishes ?? [];
    const warnings: object[] = [];
    const processes: any[] = tickProcesses();
    const server = processes.find((p) => p.id === config.serverProcessId);
    // the server forgets its clients at a restart - the last time this process knows of counts too
    const heard = [time(server?.metrics?.lastRequestAt), time(process.metrics?.lastHeardAt)].filter((x) => x !== null);
    const lastHeardAt = heard.length ? Math.max(...heard) : null;
    const source = sourceOf(lastHeardAt, now, config);
    if (source !== "centre" && wishes.length > 0)
      warnings.push({
        code: "silent", level: 1,
        ...(source === "held" ? wem("The centre is silent - its last wish holds") : wem("The centre is silent - the site's own values are used")),
      });

    const { values } = wishes.length ? await apiClient.getDeviceValues(wishes.map((w) => w.deviceId)) : { values: {} as Record<number, any> };
    // what was written last, per wish: a restart does not write it again over a person's change
    const applied: Record<string, number> = { ...(process.metrics?.applied ?? {}) };
    const rows = [];
    for (const wish of wishes) {
      // `state` - somebody commanded it; anything else is the device's initial value, not a wish
      const got = values[wish.deviceId];
      const asked = got?.source === "state" && typeof got.value === "number" ? got.value : null;
      const { value, limited } = valueOf(wish, asked, source);
      const key = `${wish.processId}:${wish.setting}`;
      if (limited) warnings.push({ code: `limited:${key}`.slice(0, 120), level: 1, ...wem("{{name}}: the centre asks for {{asked}}, {{value}} is allowed", { name: wish.name, asked, value }) });
      const target = processes.find((p) => p.id === wish.processId);
      if (!target) warnings.push({ code: `target:${key}`.slice(0, 120), level: 1, ...wem("{{name}}: its process is not there", { name: wish.name }) });
      else if (applied[key] !== value) {
        const patch = patchOf(target.config ?? {}, wish, value);
        if (patch) {
          target.config = { ...target.config, ...patch }; // the next row of this process builds on it
          await apiClient.request(`/processes/${wish.processId}/config`, { method: "PATCH", body: JSON.stringify(patch) });
          logger.info({ processId: process.id, target: wish.processId, wish: wish.name, value, source }, "central-wish: a setting follows the wish");
        }
        applied[key] = value;
      }
      rows.push({ name: wish.name, setting: wish.setting, asked, value, limited, source });
    }
    await apiClient.syncMessages(process.id, "warning", warnings);
    await apiClient.setWarning(process.id, warnings.length > 0);
    await apiClient.setMetrics(process.id, {
      source,
      lastHeardAt: lastHeardAt === null ? null : new Date(lastHeardAt).toISOString(),
      holdMin: config.holdMin ?? DEFAULTS.holdMin,
      wishes: rows,
      applied,
    });
  });
}
