/** "central-wish" process kind - API side: its settings' schema (the settings popup builds its form from it). */
const WISH = {
  type: "object",
  properties: {
    name: { title: "Name", type: "string", minLength: 1, maxLength: 60 },
    // the writable tag's device (a Set point)
    deviceId: { title: "Device the centre writes", type: "integer", minimum: 1 },
    processId: { title: "Process that follows it", type: "integer", minimum: 1 },
    // "heater.onBelow" - the section and the key in the process's config
    setting: { title: "Setting", type: "string", pattern: "^[A-Za-z][A-Za-z0-9_]*(\\.[A-Za-z0-9_]+)*$", maxLength: 120 },
    // two rows with -0.2 and 0.2 make a band around a target
    offset: { title: "Added to the value", type: "number", default: 0 },
    min: { title: "Not below", type: "number" },
    max: { title: "Not above", type: "number" },
    own: { title: "Own value without the centre", type: "number" },
  },
  required: ["name", "deviceId", "processId", "setting", "min", "max", "own"],
  additionalProperties: false,
};

const CONFIG_SCHEMA = {
  title: "Central Wish config",
  description: "Which values of the centre become settings of the processes here, within which limits, and what holds when the centre is silent",
  type: "object",
  "x-ui": "form",
  properties: {
    serverProcessId: { title: "Server the centre reads (process)", type: "integer", minimum: 1 },
    silentAfterS: { title: "Silent after, s", type: "integer", minimum: 10, maximum: 3600, default: 30 },
    holdMin: { title: "Hold the last wish, min", type: "number", minimum: 0, maximum: 1440, default: 10 },
    wishes: { title: "Wishes", type: "array", maxItems: 50, items: WISH },
  },
  additionalProperties: false,
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the API's plugin context types live in apps/api, not importable from a package
export default async function centralWishApi(_app: any, ctx: any): Promise<void> {
  ctx.registerConfigSchema?.("central-wish", CONFIG_SCHEMA);
}
