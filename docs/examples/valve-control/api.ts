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
